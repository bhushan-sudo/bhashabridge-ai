import { sendSuccess } from '../utils/apiResponse.js';
import { aiService } from '../services/ai.service.js';

export const aiController = {
  async explainContext(req, res) {
    const result = await aiService.explainContext({ ...req.body, user: req.user });
    return sendSuccess(res, result, 'Contextual explanation ready');
  },

  async suggestAlternatives(req, res) {
    const result = await aiService.suggestAlternatives({ ...req.body, user: req.user });
    return sendSuccess(res, result, 'Alternative phrasings ready');
  },
};
