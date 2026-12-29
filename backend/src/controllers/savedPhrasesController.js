import { sendSuccess } from '../utils/apiResponse.js';
import { savedPhrasesService } from '../services/savedPhrases.service.js';

export const savedPhrasesController = {
  async list(req, res) {
    const result = await savedPhrasesService.list({
      ...req.query, user: req.user, accessToken: req.accessToken,
    });
    return sendSuccess(res, result, 'Saved phrases');
  },

  async create(req, res) {
    const result = await savedPhrasesService.create({
      ...req.body, user: req.user, accessToken: req.accessToken,
    });
    return sendSuccess(res, result, 'Phrase saved', 201);
  },

  async update(req, res) {
    const result = await savedPhrasesService.update({
      id: req.params.id, ...req.body, user: req.user, accessToken: req.accessToken,
    });
    return sendSuccess(res, result, 'Phrase updated');
  },

  async remove(req, res) {
    const result = await savedPhrasesService.remove({
      id: req.params.id, user: req.user, accessToken: req.accessToken,
    });
    return sendSuccess(res, result, 'Phrase deleted');
  },
};
