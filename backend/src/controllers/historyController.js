import { sendSuccess } from '../utils/apiResponse.js';
import { historyService } from '../services/history.service.js';

export const historyController = {
  async list(req, res) {
    const result = await historyService.list({
      ...req.query, user: req.user, accessToken: req.accessToken,
    });
    return sendSuccess(res, result, 'Translation history');
  },

  async getById(req, res) {
    const result = await historyService.getById({
      id: req.params.id, user: req.user, accessToken: req.accessToken,
    });
    return sendSuccess(res, result, 'Translation found');
  },

  async remove(req, res) {
    const result = await historyService.remove({
      id: req.params.id, user: req.user, accessToken: req.accessToken,
    });
    return sendSuccess(res, result, 'Translation deleted');
  },
};
