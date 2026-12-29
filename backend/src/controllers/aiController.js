import { sendSuccess } from '../utils/apiResponse.js';
import { aiService } from '../services/ai.service.js';

/**
 * Contextual translation endpoints. Mayura stays the primary translator; these
 * endpoints only explain it and offer alternatives.
 */
export const aiController = {
  async explain(req, res) {
    const result = await aiService.explainContext(req.body);
    return sendSuccess(res, result, 'Contextual explanation ready');
  },

  async rephrase(req, res) {
    const result = await aiService.rephrase(req.body);
    return sendSuccess(res, result, 'Alternative phrasing ready');
  },

  async compare(req, res) {
    const result = await aiService.compare(req.body);
    return sendSuccess(res, result, 'Comparison ready');
  },
};
