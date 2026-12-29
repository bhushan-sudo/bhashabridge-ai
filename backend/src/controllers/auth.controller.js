import { sendSuccess } from '../utils/apiResponse.js';
import { authService } from '../services/auth.service.js';

export const authController = {
  getMe(req, res) {
    return sendSuccess(res, { user: authService.getCurrentUser(req.user) }, 'Current user');
  },

  async updateMe(req, res) {
    const user = await authService.updateProfile({ userId: req.user.id, ...req.body });
    return sendSuccess(res, { user }, 'Profile updated');
  },
};
