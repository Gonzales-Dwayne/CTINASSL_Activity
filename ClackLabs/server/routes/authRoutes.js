const express = require('express');
const { getDb } = require('../db');
const { requireAuth } = require('../middleware/auth');
const controller = require('../controllers/authController');
const { rateLimit } = require('express-rate-limit');

const router = express.Router();

router.use(getDb);
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many sign-in attempts. Try again in 15 minutes.' },
});
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many registration attempts. Try again later.' },
});
router.post('/register', registerLimiter, controller.register);
router.post('/login', authLimiter, controller.login);
router.post('/verify-email', registerLimiter, controller.verifyEmail);
router.post('/resend-verification', registerLimiter, controller.resendVerification);
router.get('/me', requireAuth, controller.me);
router.post('/logout-all', requireAuth, controller.logoutAll);

module.exports = router;
