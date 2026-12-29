import { sendSuccess } from '../utils/apiResponse.js';
import { translationService } from '../services/translationService.js';

export const translationController = {
  async translateText(req, res) {
    const result = await translationService.translateText({
      ...req.body,
      user: req.user,
      accessToken: req.accessToken,
    });

    const message = result.saved
      ? 'Translation completed and saved to your history'
      : 'Translation completed';

    return sendSuccess(res, result, message, result.saved ? 201 : 200);
  },
};
