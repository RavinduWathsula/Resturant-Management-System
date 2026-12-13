const env = require('../../config/env');
const asyncHandler = require('../../utils/asyncHandler');
const { sendSuccess } = require('../../utils/ApiResponse');
const { parseDurationToMs } = require('../../utils/jwt');
const authService = require('./auth.service');

const REFRESH_COOKIE_NAME = 'rms_refresh_token';

function getCookieOptions(maxAgeMs = parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN), rememberMe = true) {
  const opts = {
    httpOnly: true,
    secure: env.NODE_ENV === 'production',
    sameSite: env.NODE_ENV === 'production' ? 'strict' : 'lax',
    path: '/api/v1/auth',
  };
  if (rememberMe) {
    opts.maxAge = maxAgeMs;
  }
  return opts;
}

const login = asyncHandler(async (req, res) => {
  const { identifier, password, rememberMe } = req.body;
  const result = await authService.login({ identifier, password, rememberMe, req });
  res.cookie(
    REFRESH_COOKIE_NAME,
    result.refreshToken,
    getCookieOptions(result.cookieMaxAgeMs, result.rememberMe)
  );
  return sendSuccess(res, {
    message: 'Login successful',
    data: {
      accessToken: result.accessToken,
      user: result.user,
    },
  });
});

const refresh = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
  const result = await authService.refreshSession({ refreshToken, req });
  res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getCookieOptions(result.cookieMaxAgeMs, true));
  return sendSuccess(res, {
    message: 'Session refreshed',
    data: {
      accessToken: result.accessToken,
      user: result.user,
    },
  });
});

const logout = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
  await authService.logout({ refreshToken, userId: req.user?.id || null, req });
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
  return sendSuccess(res, { message: 'Logged out successfully' });
});

const me = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user.id);
  return sendSuccess(res, { data: user });
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await authService.updateOwnProfile({
    userId: req.user.id,
    data: req.body,
    req,
  });
  return sendSuccess(res, { message: 'Profile updated successfully', data: user });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  await authService.changePassword({
    userId: req.user.id,
    currentPassword,
    newPassword,
    req,
  });
  res.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/v1/auth' });
  return sendSuccess(res, { message: 'Password updated successfully. Please sign in again.' });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const { identifier } = req.body;
  const result = await authService.forgotPassword({ identifier, req });
  return sendSuccess(res, {
    message:
      'If an active account matches that email or username, a password reset instruction has been issued.',
    data: result.devResetToken ? { devResetToken: result.devResetToken } : null,
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;
  await authService.resetPassword({ token, newPassword, req });
  return sendSuccess(res, {
    message: 'Password has been reset successfully. You can now sign in with your new password.',
  });
});

module.exports = {
  login,
  refresh,
  logout,
  me,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
};
