import { Router } from 'express';

export const apiRouter = Router();

/**
 * Health check - the only endpoint that exists in the structure phase.
 * Module routers (auth, translate, speech, history, phrases, preferences)
 * are added in the following development phases and mounted here.
 */
apiRouter.get('/health', (req, res) => {
  res.json({
    success: true,
    data: {
      status: 'ok',
      service: 'bhashabridge-ai-api',
      version: '0.1.0',
      time: new Date().toISOString(),
    },
  });
});
