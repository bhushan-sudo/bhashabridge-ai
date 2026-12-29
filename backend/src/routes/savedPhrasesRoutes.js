import { Router } from 'express';
import { savedPhrasesController } from '../controllers/savedPhrasesController.js';
import { requireAuth } from '../middleware/authMiddleware.js';
import { validate } from '../middleware/validate.js';
import {
  createPhraseBodySchema, updatePhraseBodySchema, phraseIdParamSchema, phraseListQuerySchema,
} from '../validators/savedPhrases.schema.js';
import { asyncHandler } from '../utils/asyncHandler.js';

const router = Router();

router.use(requireAuth);

router.get('/', validate({ query: phraseListQuerySchema }), asyncHandler(savedPhrasesController.list));
router.post('/', validate({ body: createPhraseBodySchema }), asyncHandler(savedPhrasesController.create));
router.patch('/:id', validate({ params: phraseIdParamSchema, body: updatePhraseBodySchema }), asyncHandler(savedPhrasesController.update));
router.delete('/:id', validate({ params: phraseIdParamSchema }), asyncHandler(savedPhrasesController.remove));

export default router;
