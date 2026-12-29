import { sendSuccess } from '../utils/apiResponse.js';
import { speechService } from '../services/speech.service.js';
import { translationService } from '../services/translationService.js';

/**
 * Voice endpoints. The audio file arrives from the upload middleware
 * (req.file.buffer + req.audio.durationMs); the work happens in the services.
 */
export const speechController = {
  async transcribe(req, res) {
    const result = await speechService.transcribe({
      file: req.file,
      languageCode: req.body.languageCode ?? 'unknown',
      durationMs: req.audio?.durationMs ?? req.body.durationMs,
    });
    return sendSuccess(res, result, 'Audio transcribed');
  },

  async translateVoice(req, res) {
    const result = await speechService.translateVoice({
      file: req.file,
      targetLanguage: req.body.targetLanguage,
      sourceLanguage: req.body.sourceLanguage ?? 'auto',
      mode: req.body.mode ?? 'formal',
      speaker: req.body.speaker,
      durationMs: req.audio?.durationMs ?? req.body.durationMs,
    });

    // A signed-in user's voice translation goes into the same history as text.
    const saved = await translationService.saveVoiceTranslation({
      user: req.user,
      accessToken: req.accessToken,
      transcript: result.transcript,
      sourceLanguage: result.sourceLanguage,
      translation: result.translation,
    });

    return sendSuccess(
      res,
      { ...result, saved: saved.saved, id: saved.id, createdAt: saved.createdAt },
      saved.saved ? 'Voice translation completed and saved to your history' : 'Voice translation completed',
      201,
    );
  },
};
