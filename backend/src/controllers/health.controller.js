import { sendSuccess } from '../utils/apiResponse.js';
import { APP_INFO } from '../config/constants.js';

export const healthController = {
  getHealth(req, res) {
    return sendSuccess(res, {
      status: 'ok',
      service: APP_INFO.name,
      version: APP_INFO.version,
      uptimeSeconds: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    }, 'Service is healthy');
  },

  getApiInfo(req, res) {
    return sendSuccess(res, {
      name: APP_INFO.name,
      version: APP_INFO.version,
      basePath: '/api/v1',
      modules: ['auth', 'translate', 'speech', 'tts', 'ai', 'history', 'saved-phrases', 'preferences', 'languages'],
    }, 'BhashaBridge AI API');
  },
};
