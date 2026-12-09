import { Router } from 'express';
import {
  type AuthenticatedRequest,
  hashPassword,
  requireAuth,
  signAuthToken,
  verifyPassword,
} from '../auth.ts';
import { AuthenticationError, ConflictError, NotFoundError, sendErrorResponse } from '../errors.ts';
import { LoginRequestSchema, RegisterRequestSchema, validateRequestPayload } from '../schemas.ts';
import {
  createUser,
  DEMO_USER_EMAIL,
  findUserByEmail,
  findUserById,
  toPublicUser,
} from '../store.ts';

/**
 * Express router handling user registration, sign-in, demo access, and session inspection.
 */
export function createAuthRouter(): Router {
  const router = Router();

  router.post('/register', (req, res) => {
    try {
      const { name, email, password } = validateRequestPayload(RegisterRequestSchema, req.body);
      const existing = findUserByEmail(email);
      if (existing) {
        throw new ConflictError('An account with this email already exists.');
      }
      const user = createUser(name, email, hashPassword(password));
      const token = signAuthToken(user.id, user.email);
      res.status(201).json({ token, user: toPublicUser(user) });
    } catch (err) {
      sendErrorResponse(res, err);
    }
  });

  router.post('/login', (req, res) => {
    try {
      const { email, password } = validateRequestPayload(LoginRequestSchema, req.body);
      const user = findUserByEmail(email);
      if (!user || !verifyPassword(password, user.passwordHash)) {
        throw new AuthenticationError('Invalid email or password.');
      }
      const token = signAuthToken(user.id, user.email);
      res.json({ token, user: toPublicUser(user) });
    } catch (err) {
      sendErrorResponse(res, err);
    }
  });

  router.post('/demo', (_req, res) => {
    try {
      const demoUser = findUserByEmail(DEMO_USER_EMAIL);
      if (!demoUser) {
        res.status(500).json({ error: 'Demo workspace could not be initialized.' });
        return;
      }
      const token = signAuthToken(demoUser.id, demoUser.email);
      res.json({ token, user: toPublicUser(demoUser) });
    } catch (err) {
      sendErrorResponse(res, err);
    }
  });

  router.get('/me', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const user = req.user ? findUserById(req.user.id) : undefined;
      if (!user) {
        throw new AuthenticationError('Account not found.');
      }
      res.json({ user: toPublicUser(user) });
    } catch (err) {
      if (err instanceof NotFoundError) {
        res.status(401).json({ error: 'Account not found.' });
        return;
      }
      sendErrorResponse(res, err);
    }
  });

  return router;
}
