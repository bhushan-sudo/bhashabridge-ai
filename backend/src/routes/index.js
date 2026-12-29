import { Router } from 'express';
import healthRoutes from './health.routes.js';
import languagesRoutes from './languages.routes.js';
import authRoutes from './authRoutes.js';
import translationRoutes from './translationRoutes.js';
import speechRoutes from './speechRoutes.js';
import ttsRoutes from './tts.routes.js';
import aiRoutes from './aiRoutes.js';
import historyRoutes from './historyRoutes.js';
import savedPhrasesRoutes from './savedPhrasesRoutes.js';
import preferencesRoutes from './preferences.routes.js';
import { healthController } from '../controllers/health.controller.js';

/**
 * /api/v1 — one mount point per module. Routes only declare paths and
 * middleware; the work happens in controllers → services.
 */
export const apiRouter = Router();

apiRouter.get('/', healthController.getApiInfo);
apiRouter.use('/health', healthRoutes);
apiRouter.use('/languages', languagesRoutes);
apiRouter.use('/auth', authRoutes);
apiRouter.use('/translate', translationRoutes);
apiRouter.use('/speech', speechRoutes);
apiRouter.use('/tts', ttsRoutes);
apiRouter.use('/ai', aiRoutes);
apiRouter.use('/history', historyRoutes);
apiRouter.use('/saved-phrases', savedPhrasesRoutes);
apiRouter.use('/preferences', preferencesRoutes);
