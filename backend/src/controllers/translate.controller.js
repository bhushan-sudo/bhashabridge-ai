import { sendSuccess } from '../utils/apiResponse.js';
import { translateService } from '../services/translate.service.js';

export const translateController = {
  async translateText(req, res) {
    const result = await translateService.translateText({ ...req.body, user: req.user });
    return sendSuccess(res, result, 'Translation completed', 201);
  },
};
