import { sendSuccess } from '../utils/apiResponse.js';
import { ttsService } from '../services/tts.service.js';

export const ttsController = {
  async synthesize(req, res) {
    const result = await ttsService.synthesize({ ...req.body, user: req.user });
    return sendSuccess(res, result, 'Speech generated');
  },
};
