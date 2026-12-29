import { Router } from 'express';
import { historyController } from '../controllers/historyController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import { historyListQuerySchema, historyIdParamSchema } from '../validators/history.schema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: historyListQuerySchema }), asyncHandler(historyController.list));
router.get('/:id', validate({ params: historyIdParamSchema }), asyncHandler(historyController.getById));
router.delete('/:id', validate({ params: historyIdParamSchema }), asyncHandler(historyController.remove));

export default router;
