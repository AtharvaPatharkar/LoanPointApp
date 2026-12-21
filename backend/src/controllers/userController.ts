import { ServerResponse } from 'node:http';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { sendSuccess, sendError } from '../utils/http.js';
import { userService } from '../services/userService.js';
import {
  logProfileGet,
  logProfileUpdateStart,
  logProfileUpdateResult,
  logProfileError,
} from '../utils/profileLogger.js';

export async function handleGetProfile(req: AuthenticatedRequest, res: ServerResponse) {
  if (!req.user) {
    logProfileError('GET /user/profile (401)', undefined, 'Unauthorized');
    return sendError(res, 401, 'Unauthorized');
  }

  const start = Date.now();
  try {
    const user = await userService.getProfileByMobile(req.user.mobile);
    if (!user) {
      logProfileGet({ mobile: req.user.mobile, status: 404, user: null, durationMs: Date.now() - start });
      return sendError(res, 404, 'User profile not found');
    }
    logProfileGet({ mobile: req.user.mobile, status: 200, user, durationMs: Date.now() - start });
    return sendSuccess(res, { user });
  } catch (err: any) {
    logProfileError('GET /user/profile', req.user.mobile, err);
    return sendError(res, 500, err.message || 'Failed to fetch profile');
  }
}

export async function handleUpdateProfile(req: AuthenticatedRequest, res: ServerResponse) {
  if (!req.user) {
    logProfileError('PUT /user/profile (401)', undefined, 'Unauthorized');
    return sendError(res, 401, 'Unauthorized');
  }

  const start = Date.now();
  const body = req.parsedBody || {};
  logProfileUpdateStart(req.user.mobile, body);

  try {
    const user = await userService.updateProfile(req.user.mobile, body);
    logProfileUpdateResult({
      mobile: req.user.mobile,
      success: true,
      status: 200,
      updatedFields: Object.keys(body),
      durationMs: Date.now() - start,
    });
    return sendSuccess(res, { user }, 'Profile updated successfully');
  } catch (err: any) {
    logProfileUpdateResult({
      mobile: req.user.mobile,
      success: false,
      status: 500,
      updatedFields: [],
      durationMs: Date.now() - start,
    });
    logProfileError('PUT /user/profile', req.user.mobile, err);
    return sendError(res, 500, err.message || 'Failed to update profile');
  }
}

export async function handleGetKycStep(req: AuthenticatedRequest, res: ServerResponse) {
  if (!req.user) {
    return sendError(res, 401, 'Unauthorized');
  }

  const stepNum = Number(req.params?.step);
  if (!Number.isInteger(stepNum) || stepNum < 1 || stepNum > 8) {
    return sendError(res, 400, 'Invalid KYC step. Must be between 1 and 8.');
  }

  try {
    const data = await userService.getKycStep(req.user.userId, stepNum);
    if (!data) {
      return sendError(res, 404, 'User profile not found');
    }
    return sendSuccess(res, { step: stepNum, data }, `KYC step ${stepNum} fetched successfully`);
  } catch (err: any) {
    logProfileError(`GET /user/kyc/step/${stepNum}`, req.user.mobile, err);
    return sendError(res, 500, err.message || `Failed to fetch KYC step ${stepNum}`);
  }
}

export async function handleUpdateKycStep(req: AuthenticatedRequest, res: ServerResponse) {
  if (!req.user) {
    return sendError(res, 401, 'Unauthorized');
  }

  const stepNum = Number(req.params?.step);
  if (!Number.isInteger(stepNum) || stepNum < 1 || stepNum > 8) {
    return sendError(res, 400, 'Invalid KYC step. Must be between 1 and 8.');
  }

  const body = req.parsedBody || {};
  try {
    const user = await userService.updateKycStep(req.user.userId, stepNum, body);
    if (!user) {
      return sendError(res, 404, 'User profile not found');
    }
    return sendSuccess(res, { user }, `KYC step ${stepNum} saved successfully`);
  } catch (err: any) {
    logProfileError(`PUT /user/kyc/step/${stepNum}`, req.user.mobile, err);
    return sendError(res, 500, err.message || `Failed to save KYC step ${stepNum}`);
  }
}

export async function handleGetAllUsers(req: AuthenticatedRequest, res: ServerResponse) {
  try {
    const users = await userService.getAllUsers();
    return sendSuccess(res, { users });
  } catch (err: any) {
    return sendError(res, 500, err.message || 'Failed to fetch users');
  }
}

export async function handleAdminUpdateUser(req: AuthenticatedRequest, res: ServerResponse) {
  const userId = req.params?.id;
  if (!userId) {
    return sendError(res, 400, 'User ID parameter is required');
  }

  try {
    const user = await userService.adminUpdateUser(userId, req.parsedBody || {});
    if (!user) {
      return sendError(res, 404, 'User not found');
    }
    return sendSuccess(res, { user }, 'User profile updated successfully by admin');
  } catch (err: any) {
    return sendError(res, 500, err.message || 'Failed to update user profile');
  }
}

export async function handleAdminCreateUser(req: AuthenticatedRequest, res: ServerResponse) {
  try {
    const user = await userService.adminCreateCustomer(req.parsedBody || {});
    return sendSuccess(res, { user }, 'Customer created successfully', 201);
  } catch (err: any) {
    const statusCode = err.message?.includes('already registered') || err.message?.includes('valid 10-digit') ? 400 : 500;
    return sendError(res, statusCode, err.message || 'Failed to create customer');
  }
}

export async function handleAdminDeleteUser(req: AuthenticatedRequest, res: ServerResponse) {
  const userId = req.params?.id;
  if (!userId) {
    return sendError(res, 400, 'User ID parameter is required');
  }

  try {
    const result = await userService.adminDeleteCustomer(userId);
    return sendSuccess(res, result, 'Customer deleted successfully');
  } catch (err: any) {
    const statusCode = err.message?.includes('not found') ? 404 : 500;
    return sendError(res, statusCode, err.message || 'Failed to delete customer');
  }
}

export async function handleAdminDeleteUserDocument(req: AuthenticatedRequest, res: ServerResponse) {
  const userId = req.params?.userId;
  const docId = req.params?.docId;
  if (!userId || !docId) {
    return sendError(res, 400, 'User ID and Document ID parameters are required');
  }

  try {
    const user = await userService.getProfileByUserId(userId);
    if (!user) {
      return sendError(res, 404, 'User profile not found');
    }
    const documents = await userService.deleteUserDocument(user.mobile, docId);
    return sendSuccess(res, { documents }, 'Document removed successfully by admin');
  } catch (err: any) {
    return sendError(res, 500, err.message || 'Failed to remove customer document');
  }
}

export async function handleSaveDocument(req: AuthenticatedRequest, res: ServerResponse) {
  if (!req.user) {
    return sendError(res, 401, 'Unauthorized');
  }

  const { document } = req.parsedBody || {};
  if (!document || !document.id) {
    return sendError(res, 400, 'Valid document item payload is required');
  }

  try {
    const documents = await userService.saveUserDocument(req.user.mobile, document);
    return sendSuccess(res, { documents }, 'Document saved successfully');
  } catch (err: any) {
    return sendError(res, 500, err.message || 'Failed to save document');
  }
}

export async function handleDeleteDocument(req: AuthenticatedRequest, res: ServerResponse) {
  if (!req.user) {
    return sendError(res, 401, 'Unauthorized');
  }

  const docId = req.params?.id;
  if (!docId) {
    return sendError(res, 400, 'Document ID parameter is required');
  }

  try {
    const documents = await userService.deleteUserDocument(req.user.mobile, docId);
    return sendSuccess(res, { documents }, 'Document deleted successfully');
  } catch (err: any) {
    return sendError(res, 500, err.message || 'Failed to delete document');
  }
}
