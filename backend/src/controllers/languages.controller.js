import { sendSuccess } from '../utils/apiResponse.js';
import { languagesService } from '../services/languages.service.js';

export const languagesController = {
  list(req, res) {
    return sendSuccess(res, {
      languages: languagesService.list(),
      meta: languagesService.meta(),
    }, 'Supported languages');
  },
};
