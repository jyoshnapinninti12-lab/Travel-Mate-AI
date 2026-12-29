import { Router } from 'express';
import { config } from '../config.js';
import { requireAuth } from '../middleware/auth.js';
import { getStore } from '../repositories/index.js';
import { authCredentialsSchema, authSignUpSchema } from '../schemas.js';

const router = Router();

router.post('/signup', async (req, res, next) => {
  try {
    const body = authSignUpSchema.parse(req.body);
    const store = getStore();
    const result = await store.signUp(body);
    return res.status(201).json({
      ...result,
      auth_mode: config.authMode,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const body = authCredentialsSchema.parse(req.body);
    const store = getStore();
    const result = await store.signIn(body);
    return res.json({
      ...result,
      auth_mode: config.authMode,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/logout', (_req, res) => {
  return res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  return res.json({
    user: req.user,
    auth_mode: config.authMode,
  });
});

export default router;
