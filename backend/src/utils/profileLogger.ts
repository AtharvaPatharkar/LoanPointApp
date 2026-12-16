const isDev = process.env.NODE_ENV !== 'production';

const SENSITIVE_KEYS = new Set([
  'aadhaarnumber',
  'aadhaar_number',
  'aadhaarlastfour',
  'aadhaar_last_four',
  'pannumber',
  'pan_number',
  'bankaccountnumber',
  'bank_account_number',
  'accountnumber',
  'otp',
  'password',
  'token',
  'refreshtoken',
  'authorization',
]);

export function maskMobile(mobile: string | undefined): string {
  const digits = (mobile || '').replace(/\D/g, '');
  if (digits.length < 4) return '******';
  return `${digits.slice(0, 2)}******${digits.slice(-2)}`;
}

export function sanitizeFields(obj: Record<string, any> | undefined): Record<string, unknown> {
  if (!obj || typeof obj !== 'object') return {};
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (SENSITIVE_KEYS.has(k.toLowerCase())) {
      out[k] = '[REDACTED]';
    } else if (k === 'kycDetails' && v && typeof v === 'object') {
      out[k] = `[Object: ${Object.keys(v).length} keys]`;
    } else if (k === 'documents' && Array.isArray(v)) {
      out[k] = `[Array: ${v.length} items]`;
    } else {
      out[k] = v;
    }
  }
  return out;
}

export function logProfileGet(params: {
  mobile: string;
  status: number;
  user: Record<string, any> | null;
  durationMs: number;
}) {
  if (!isDev) return;
  const ts = new Date().toISOString();
  const fieldCount = params.user ? Object.keys(params.user).length : 0;
  console.log('\n=======================================================');
  console.log(`[PROFILE GET] ${ts}`);
  console.log(`- Endpoint: GET /api/v1/user/profile`);
  console.log(`- User: ${maskMobile(params.mobile)}`);
  console.log(`- DB Status: ${params.user ? 'FOUND' : 'NOT_FOUND'}`);
  console.log(`- HTTP Status: ${params.status}`);
  console.log(`- Fields Returned: ${fieldCount}`);
  console.log(`- Duration: ${params.durationMs}ms`);
  console.log('=======================================================');
}

export function logProfileUpdateStart(mobile: string, body: Record<string, any>) {
  if (!isDev) return;
  const ts = new Date().toISOString();
  const keys = Object.keys(body || {});
  const sanitized = sanitizeFields(body);
  console.log('\n=======================================================');
  console.log(`[PROFILE UPDATE STARTED] ${ts}`);
  console.log(`- Method: PUT`);
  console.log(`- Endpoint: /api/v1/user/profile`);
  console.log(`- User: ${maskMobile(mobile)}`);
  console.log(`- Received Fields (${keys.length}): ${keys.join(', ') || 'none'}`);
  console.log(`- Sanitized Values:`, JSON.stringify(sanitized));
}

export function logDatabaseUpdate(params: {
  mobile: string;
  fieldCount: number;
  success: boolean;
  error?: string;
}) {
  if (!isDev) return;
  console.log(`[DATABASE UPDATE]`);
  console.log(`- User: ${maskMobile(params.mobile)}`);
  console.log(`- Fields Evaluated: ${params.fieldCount}`);
  console.log(`- Query Status: ${params.success ? 'SUCCESS' : 'FAILED'}`);
  if (params.error) {
    console.log(`- DB Error: ${params.error}`);
  }
}

export function logProfileUpdateResult(params: {
  mobile: string;
  success: boolean;
  status: number;
  updatedFields: string[];
  durationMs: number;
}) {
  if (!isDev) return;
  console.log(`[PROFILE UPDATE RESULT]`);
  console.log(`- Status: ${params.success ? 'SUCCESS' : 'FAILED'} (HTTP ${params.success ? params.status : params.status})`);
  console.log(`- Updated Fields: ${params.updatedFields.join(', ') || 'none'}`);
  console.log(`- Duration: ${params.durationMs}ms`);
  console.log('=======================================================');
}

export function logProfileError(context: string, mobile: string | undefined, err: unknown) {
  const msg = err instanceof Error ? err.message : String(err);
  console.error(`[PROFILE ERROR] [${context}] user=${maskMobile(mobile)} error=${msg}`);
}
