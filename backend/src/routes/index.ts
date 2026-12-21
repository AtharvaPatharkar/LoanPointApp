import { ServerResponse } from 'node:http';
import { AuthenticatedRequest, authenticate, requireAdmin } from '../middleware/auth.js';
import { sendError } from '../utils/http.js';
import * as authController from '../controllers/authController.js';
import * as userController from '../controllers/userController.js';
import * as loanController from '../controllers/loanController.js';
import * as businessController from '../controllers/businessController.js';
import * as imageKitController from '../controllers/imageKitController.js';
import { testDbConnection } from '../database/index.js';
import { config } from '../config/index.js';

export type RouteHandler = (req: AuthenticatedRequest, res: ServerResponse) => Promise<any> | any;

interface RouteDefinition {
  method: string;
  pattern: RegExp;
  paramNames: string[];
  handler: RouteHandler;
  authRequired?: boolean;
  adminRequired?: boolean;
}

export class Router {
  private routes: RouteDefinition[] = [];

  public register(
    method: string,
    path: string,
    handler: RouteHandler,
    options: { auth?: boolean; admin?: boolean } = {}
  ) {
    const paramNames: string[] = [];
    const regexPath = path.replace(/:([a-zA-Z0-9_]+)/g, (_, paramName) => {
      paramNames.push(paramName);
      return '([^/]+)';
    });

    const pattern = new RegExp(`^${regexPath}$`);
    this.routes.push({
      method: method.toUpperCase(),
      pattern,
      paramNames,
      handler,
      authRequired: options.auth,
      adminRequired: options.admin,
    });
  }

  public async dispatch(req: AuthenticatedRequest, res: ServerResponse, pathname: string) {
    const method = req.method?.toUpperCase() || 'GET';

    for (const route of this.routes) {
      if (route.method !== method) continue;

      const match = pathname.match(route.pattern);
      if (match) {
        req.params = {};
        for (let i = 0; i < route.paramNames.length; i++) {
          req.params[route.paramNames[i]] = decodeURIComponent(match[i + 1]);
        }

        // Authorization checks
        if (route.adminRequired) {
          if (!requireAdmin(req, res)) return;
        } else if (route.authRequired) {
          if (!authenticate(req, res)) return;
        }

        return await route.handler(req, res);
      }
    }

    sendError(res, 404, `Endpoint ${method} ${pathname} not found`);
  }
}

export function buildAppRouter(): Router {
  const router = new Router();

  // Health check
  router.register('GET', '/api/v1/health', async (_req, res) => {
    const dbOk = await testDbConnection();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(
      JSON.stringify({
        success: true,
        message: 'LoanPoint Backend is running',
        status: 'healthy',
        database: dbOk ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      })
    );
  });

  // Google Places Reviews Proxy (cached 1 hour)
  let cachedReviews: { data: any; expiresAt: number } | null = null;
  router.register('GET', '/api/v1/reviews', async (_req, res) => {
    try {
      if (cachedReviews && cachedReviews.expiresAt > Date.now()) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: cachedReviews.data }));
        return;
      }
      const apiKey = config.googlePlacesApiKey;
      const placeId = config.googlePlaceId || 'ChIJLy2Wo0HW0TsRiEKAhjtJx9U';
      if (!apiKey) {
        sendError(res, 500, 'GOOGLE_PLACES_API_KEY is not configured');
        return;
      }
      const url = `https://maps.googleapis.com/maps/api/place/details/json?place_id=${encodeURIComponent(placeId)}&fields=name,rating,user_ratings_total,reviews&key=${encodeURIComponent(apiKey)}`;
      const gRes = await fetch(url);
      const gJson: any = await gRes.json();
      if (gJson?.status === 'OK' && gJson?.result) {
        cachedReviews = {
          data: {
            rating: gJson.result.rating,
            user_ratings_total: gJson.result.user_ratings_total,
            reviews: gJson.result.reviews || [],
          },
          expiresAt: Date.now() + 60 * 60 * 1000,
        };
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, data: cachedReviews.data }));
        return;
      }
      sendError(res, 502, gJson?.error_message || 'Failed to fetch Google Places reviews');
    } catch (err: any) {
      sendError(res, 500, err?.message || 'Reviews proxy error');
    }
  });

  // Google Sheets Sync (Admin) - Service Account JWT
  router.register('POST', '/api/v1/admin/sync-google-sheet', async (req, res) => {
    try {
      const fs = await import('fs');
      const path = await import('path');
      const crypto = await import('crypto');

      const sheetId = (process.env.GOOGLE_SHEET_ID || '1F4Ee39mVdUPDanhBY7uilmAC_PMu69LTmQqxZYyrr-U').trim();
      let clientEmail = (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL || '').trim();
      let privateKey = (process.env.GOOGLE_PRIVATE_KEY || '').replace(/\\n/g, '\n').trim();

      if (!clientEmail || !privateKey) {
        if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON) {
          const sa = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
          clientEmail = sa.client_email;
          privateKey = sa.private_key;
        } else {
          const candidates = [
            process.env.GOOGLE_SERVICE_ACCOUNT_FILE ? path.resolve(process.cwd(), process.env.GOOGLE_SERVICE_ACCOUNT_FILE.trim()) : '',
            '/etc/secrets/google-service-account.json',
            path.resolve(process.cwd(), 'google-service-account.json'),
          ].filter(Boolean);
          const foundPath = candidates.find((p) => fs.existsSync(p));
          if (!foundPath) {
            sendError(res, 500, 'Missing GOOGLE_SERVICE_ACCOUNT_EMAIL / GOOGLE_PRIVATE_KEY in .env');
            return;
          }
          const sa = JSON.parse(fs.readFileSync(foundPath, 'utf8'));
          clientEmail = sa.client_email;
          privateKey = sa.private_key;
        }
      }

      const nowSec = Math.floor(Date.now() / 1000);
      const header = Buffer.from(JSON.stringify({ alg: 'RS256', typ: 'JWT' })).toString('base64url');
      const claim = Buffer.from(
        JSON.stringify({
          iss: clientEmail,
          scope: 'https://www.googleapis.com/auth/spreadsheets',
          aud: 'https://oauth2.googleapis.com/token',
          exp: nowSec + 3600,
          iat: nowSec,
        })
      ).toString('base64url');
      const signer = crypto.createSign('RSA-SHA256');
      signer.update(`${header}.${claim}`);
      const signature = signer.sign(privateKey, 'base64url');
      const jwt = `${header}.${claim}.${signature}`;

      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
          assertion: jwt,
        }).toString(),
      });
      const tokenJson: any = await tokenRes.json();
      if (!tokenJson?.access_token) {
        sendError(res, 401, tokenJson?.error_description || 'Failed to obtain Google Service Account access token');
        return;
      }

      const accessToken = tokenJson.access_token;
      const { getDb } = await import('../database/index.js');
      const sql = getDb();
      let body: any = (req as any).body;
      if (!body || (typeof body === 'object' && !Array.isArray(body) && Object.keys(body).length === 0)) {
        const chunks: Buffer[] = [];
        for await (const chunk of req) {
          chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        }
        const rawBody = Buffer.concat(chunks).toString('utf8').trim();
        body = rawBody ? JSON.parse(rawBody) : {};
      }
      if (typeof body === 'string') {
        body = JSON.parse(body);
      }
      const tabName = String(body.tabName || 'Sheet1').trim();
      const headers: any[] = Array.isArray(body.headers) ? body.headers : [];
      const rows: any[][] = Array.isArray(body.rows) ? body.rows : [];

      const syncSingleTab = async (tName: string, tHeaders: any[], tRows: any[][]) => {
        const values = tHeaders.length > 0 ? [tHeaders, ...tRows] : tRows;
        console.log(`[GoogleSheetsSync] tab=${tName} headers=${tHeaders.length} rows=${tRows.length} sheetId=${sheetId}`);

        const metaRes = await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}?fields=sheets.properties.title`,
          { headers: { Authorization: `Bearer ${accessToken}` } }
        );
        const metaJson: any = await metaRes.json();
        const existingTabs: string[] = (metaJson?.sheets || []).map((s: any) => s?.properties?.title);
        if (!existingTabs.includes(tName)) {
          await fetch(
            `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}:batchUpdate`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                requests: [{ addSheet: { properties: { title: tName } } }],
              }),
            }
          );
        }

        const range = encodeURIComponent(`${tName}!A1`);
        await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${range}:clear`,
          {
            method: 'POST',
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );

        const updateRes = await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${range}?valueInputOption=USER_ENTERED`,
          {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ values }),
          }
        );
        const updateJson: any = await updateRes.json();
        console.log(`[GoogleSheetsSync] updateRes status=${updateRes.status}`, JSON.stringify(updateJson));
        if (!updateRes.ok) {
          throw new Error(updateJson?.error?.message || 'Google Sheets update failed');
        }
        return updateJson?.updatedRows || values.length;
      };

      if (headers.length === 0 && rows.length === 0) {
        const safeQuery = async (fn: () => Promise<any[]>) => {
          try {
            return await fn();
          } catch {
            return [];
          }
        };
        const loansRows = await safeQuery(() => sql`SELECT * FROM loan_applications ORDER BY created_at DESC`);
        const insRows = await safeQuery(() => sql`SELECT * FROM insurance_applications ORDER BY created_at DESC`);
        const refRows = await safeQuery(() => sql`SELECT * FROM referral_leads ORDER BY created_at DESC`);
        const usersRows = await safeQuery(() => sql`SELECT * FROM users ORDER BY created_at DESC`);
        const msgRows = await safeQuery(() => sql`SELECT * FROM customer_messages ORDER BY created_at DESC`);

        const totalUpdated =
          (await syncSingleTab(
            'Loans',
            ['App ID', 'Applicant Name', 'Mobile', 'Loan Type', 'Amount', 'Status', 'Bank Name', 'Submission Date', 'Remarks'],
            loansRows.map((r: any) => [r.id, r.applicant_name || '', r.applicant_mobile || r.mobile || '', r.loan_type_name || '', r.requested_amount || 0, r.status || '', r.bank_name || '', r.submission_date || '', r.remarks || ''])
          )) +
          (await syncSingleTab(
            'Insurance',
            ['Request ID', 'Applicant Name', 'Mobile', 'Insurance Type', 'Status', 'Remarks'],
            insRows.map((r: any) => [r.id, r.applicant_name || '', r.mobile || '', r.insurance_type_name || r.insurance_type || '', r.status || '', r.remarks || ''])
          )) +
          (await syncSingleTab(
            'Referrals',
            ['Lead ID', 'Friend Name', 'Friend Mobile', 'Product', 'City', 'Status', 'Payout Amount', 'Payout Status', 'Referrer Mobile'],
            refRows.map((r: any) => [r.id, r.friend_name || '', r.friend_mobile || '', r.loan_product || '', r.city || '', r.status || '', r.payout_amount || 0, r.payout_status || '', r.referrer_mobile || ''])
          )) +
          (await syncSingleTab(
            'Users',
            ['Name', 'Mobile', 'Email', 'City', 'Employment', 'Monthly Income', 'PAN', 'KYC Verified', 'Referral Code'],
            usersRows.map((r: any) => [r.name || '', r.mobile || '', r.email || '', r.city || '', r.employment_type || '', r.monthly_income || 0, r.pan_number || '', r.is_kyc_completed ? 'Yes' : 'No', r.referral_code || r.mobile || ''])
          )) +
          (await syncSingleTab(
            'Messages',
            ['Message ID', 'User Name', 'User Mobile', 'Title', 'Message', 'Date'],
            msgRows.map((r: any) => [r.id || '', r.user_name || '', r.user_mobile || '', r.title || '', r.message || '', r.created_at || ''])
          ));

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, updatedRows: totalUpdated, sheetUrl: `https://docs.google.com/spreadsheets/d/${sheetId}` }));
        return;
      }

      const updatedRows = await syncSingleTab(tabName, headers, rows);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          success: true,
          updatedRows,
          sheetUrl: `https://docs.google.com/spreadsheets/d/${sheetId}`,
        })
      );
    } catch (err: any) {
      console.error('Google Sheets sync error:', err);
      sendError(res, 500, err?.message || 'Google Sheets sync error');
    }
  });

  // Auth Routes
  router.register('POST', '/api/v1/auth/validate-referral', authController.handleValidateReferral);
  router.register('POST', '/api/v1/auth/request-otp', authController.handleRequestOtp);
  router.register('POST', '/api/v1/auth/verify-otp', authController.handleVerifyOtp);
  router.register('POST', '/api/v1/auth/register', authController.handleRegister);
  router.register('POST', '/api/v1/auth/admin-login', authController.handleAdminLogin);
  router.register('POST', '/api/v1/auth/refresh', authController.handleRefreshToken);
  router.register('POST', '/api/v1/auth/logout', authController.handleLogout);

  // User Profile Routes (Authenticated)
  router.register('GET', '/api/v1/user/profile', userController.handleGetProfile, { auth: true });
  router.register('PUT', '/api/v1/user/profile', userController.handleUpdateProfile, { auth: true });
  router.register('GET', '/api/v1/user/kyc/step/:step', userController.handleGetKycStep, { auth: true });
  router.register('PUT', '/api/v1/user/kyc/step/:step', userController.handleUpdateKycStep, { auth: true });
  router.register('POST', '/api/v1/user/documents', userController.handleSaveDocument, { auth: true });
  router.register('DELETE', '/api/v1/user/documents/:id', userController.handleDeleteDocument, { auth: true });

  // Loan Application Routes
  router.register('GET', '/api/v1/loans/applications', loanController.handleGetApplications, { auth: true });
  router.register('GET', '/api/v1/loans/applications/:id', loanController.handleGetApplicationById, { auth: true });
  router.register('POST', '/api/v1/loans/enquiry', loanController.handleSubmitEnquiry, { auth: true });

  // Insurance Routes
  router.register('GET', '/api/v1/insurance', businessController.handleGetInsurance, { auth: true });
  router.register('POST', '/api/v1/insurance', businessController.handleCreateInsurance, { auth: true });

  // Referral Routes
  router.register('GET', '/api/v1/referrals', businessController.handleGetReferrals, { auth: true });
  router.register('POST', '/api/v1/referrals', businessController.handleCreateReferral, { auth: true });

  // ImageKit Secure Routes
  router.register('GET', '/api/v1/imagekit/auth', imageKitController.handleGetImageKitAuth, { auth: true });
  router.register('POST', '/api/v1/imagekit/upload', imageKitController.handleUploadFile, { auth: true });

  // Admin Operations (Admin auth required)
  router.register('GET', '/api/v1/admin/users', userController.handleGetAllUsers, { admin: true });
  router.register('POST', '/api/v1/admin/users', userController.handleAdminCreateUser, { admin: true });
  router.register('PUT', '/api/v1/admin/users/:id', userController.handleAdminUpdateUser, { admin: true });
  router.register('DELETE', '/api/v1/admin/users/:id', userController.handleAdminDeleteUser, { admin: true });
  router.register('DELETE', '/api/v1/admin/users/:userId/documents/:docId', userController.handleAdminDeleteUserDocument, { admin: true });
  router.register('GET', '/api/v1/admin/loans', loanController.handleGetAllApplications, { admin: true });
  router.register('PUT', '/api/v1/admin/loans/:id/status', loanController.handleUpdateApplicationStatus, { admin: true });
  router.register('GET', '/api/v1/admin/insurance', businessController.handleGetAllInsurance, { admin: true });
  router.register('PUT', '/api/v1/admin/insurance/:id/status', businessController.handleUpdateInsuranceStatus, { admin: true });
  router.register('GET', '/api/v1/admin/referrals', businessController.handleGetAllReferrals, { admin: true });
  router.register('PUT', '/api/v1/admin/referrals/:id/status', businessController.handleUpdateReferralStatus, { admin: true });
  router.register('DELETE', '/api/v1/admin/referrals/:id', businessController.handleDeleteReferral, { admin: true });

  return router;
}
