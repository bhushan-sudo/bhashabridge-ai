import { sendSuccess } from '../utils/apiResponse.js';
import { authService } from '../services/auth.service.js';

export const authController = {
  async register(req, res) {
    const result = await authService.register(req.body);
    const message = result.needsEmailConfirmation
      ? 'Account created — check your email to confirm the address, then sign in.'
      : 'Account created';
    return sendSuccess(res, result, message, 201);
  },

  async login(req, res) {
    const result = await authService.login(req.body);
    return sendSuccess(res, result, 'Signed in');
  },

  async logout(req, res) {
    const result = await authService.logout({ accessToken: req.accessToken });
    return sendSuccess(res, result, 'Signed out');
  },

  async forgotPassword(req, res) {
    const result = await authService.forgotPassword(req.body);
    return sendSuccess(res, result, 'Password reset requested');
  },

  async resetPassword(req, res) {
    const result = await authService.resetPassword(req.body);
    return sendSuccess(res, result, 'Password updated — you can sign in now');
  },

  async getMe(req, res) {
    const user = await authService.getMe({ user: req.user, accessToken: req.accessToken });
    return sendSuccess(res, { user }, 'Current user');
  },

  async updateMe(req, res) {
    const user = await authService.updateProfile({
      user: req.user,
      accessToken: req.accessToken,
      ...req.body,
    });
    return sendSuccess(res, { user }, 'Profile updated');
  },
};
