import { Router } from 'express';
import { requireAuth } from '../middleware/auth.js';
import { getStore } from '../repositories/index.js';
import { updatePackingItemSchema, uuidSchema } from '../schemas.js';

const router = Router();

router.use(requireAuth);

router.patch('/:itemId', async (req, res, next) => {
  try {
    const itemId = uuidSchema.parse(req.params.itemId);
    const updates = updatePackingItemSchema.parse(req.body);
    const store = getStore();
    const item = await store.updatePackingItem(req.user.id, itemId, updates, req.accessToken);
    return res.json({ item });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:itemId', async (req, res, next) => {
  try {
    const itemId = uuidSchema.parse(req.params.itemId);
    const store = getStore();
    const result = await store.deletePackingItem(req.user.id, itemId, req.accessToken);
    return res.json(result);
  } catch (err) {
    return next(err);
  }
});

export default router;
