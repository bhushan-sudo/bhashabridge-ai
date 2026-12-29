import { sendSuccess } from '../utils/apiResponse.js';
import { speechService } from '../services/speech.service.js';

export const speechController = {
  async transcribe(req, res) {
    const result = await speechService.transcribe({
      file: req.file, ...req.body, user: req.user,
    });
    return sendSuccess(res, result, 'Audio transcribed');
  },

  async translateVoice(req, res) {
    const result = await speechService.translateVoice({
      file: req.file, ...req.body, user: req.user,
    });
    return sendSuccess(res, result, 'Voice translation completed', 201);
  },
};
