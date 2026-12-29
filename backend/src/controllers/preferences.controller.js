import { sendSuccess } from '../utils/apiResponse.js';
import { preferencesService } from '../services/preferences.service.js';

export const preferencesController = {
  async get(req, res) {
    const result = await preferencesService.get({ user: req.user, accessToken: req.accessToken });
    return sendSuccess(res, result, 'Preferences');
  },

  async update(req, res) {
    const result = await preferencesService.update({
      ...req.body, user: req.user, accessToken: req.accessToken,
    });
    return sendSuccess(res, result, 'Preferences saved');
  },
};
