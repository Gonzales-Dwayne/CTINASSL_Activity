const bcrypt = require('bcryptjs');
const { createHash, randomBytes } = require('crypto');
const { normalizeEmail } = require('../utils/helpers');
const { requireEmailVerification } = require('../config');
const { sendVerificationEmail } = require('../utils/email');
const { recordAuthAudit } = require('../utils/authAudit');
const { authResponse, publicUser } = require('../utils/auth');
const { getPasswordValidationError } = require('../utils/passwordValidation');
const {
  findByEmail,
  createUser,
  findById,
} = require('../models/userModel');

async function register(req, res, next) {
  try {
    const name = String(req.body?.name || '').trim();
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || '');

    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ error: 'Please enter a name between 2 and 80 characters.' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    const passwordError = getPasswordValidationError(password);
    if (passwordError) return res.status(400).json({ error: passwordError });

    if (await findByEmail(email)) {
      return res.status(409).json({ error: 'An account with that email already exists.' });
    }

    const now = new Date();
    const passwordHash = await bcrypt.hash(password, 10);
    const verificationToken = requireEmailVerification ? randomBytes(32).toString('hex') : null;
    const result = await createUser({
      name,
      email,
      passwordHash,
      role: 'customer',
      cart: [],
      wishlist: [],
      sessionVersion: 0,
      emailVerificationPending: requireEmailVerification,
      ...(verificationToken ? {
        emailVerificationTokenHash: createHash('sha256').update(verificationToken).digest('hex'),
        emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      } : { emailVerifiedAt: now }),
      createdAt: now,
      updatedAt: now,
    });

    const user = await findById(result.insertedId);
    if (verificationToken) {
      await sendVerificationEmail(email, verificationToken);
      await recordAuthAudit('register', { userId: user._id, email, outcome: 'verification_pending' });
      return res.status(201).json({ requiresVerification: true });
    }
    await recordAuthAudit('register', { userId: user._id, email });
    return res.status(201).json(authResponse(user));
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ error: 'An account with that email already exists.' });
    }
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const user = await findByEmail(email);
    if (!user?.passwordHash) {
      await recordAuthAudit('login', { email, outcome: 'failed' });
      return res.status(401).json({ error: 'Incorrect email or password.' });
    }
    if (user.emailVerificationPending) {
      await recordAuthAudit('login', { userId: user._id, email, outcome: 'verification_pending' });
      return res.status(403).json({ error: 'Verify your email before signing in.' });
    }
    if (user.disabledAt) {
      await recordAuthAudit('login', { userId: user._id, email, outcome: 'suspended' });
      return res.status(403).json({ error: 'This account is suspended. Contact the store administrator.' });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      await recordAuthAudit('login', { userId: user._id, email, outcome: 'failed' });
      return res.status(401).json({ error: 'Incorrect email or password.' });
    }

    await recordAuthAudit('login', { userId: user._id, email });
    return res.json(authResponse(user));
  } catch (error) {
    return next(error);
  }
}

async function verifyEmail(req, res, next) {
  try {
    const token = String(req.body?.token || '');
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return res.status(400).json({ error: 'This verification link is invalid or expired.' });
    }
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const users = require('../models/collections').users();
    const user = await users.findOne({
      emailVerificationTokenHash: tokenHash,
      emailVerificationExpiresAt: { $gt: new Date() },
      emailVerificationPending: true,
    });
    if (!user) return res.status(400).json({ error: 'This verification link is invalid or expired.' });
    await users.updateOne({ _id: user._id }, {
      $set: { emailVerifiedAt: new Date(), emailVerificationPending: false, updatedAt: new Date().toISOString() },
      $unset: { emailVerificationTokenHash: '', emailVerificationExpiresAt: '' },
    });
    await recordAuthAudit('email_verified', { userId: user._id, email: user.email });
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
}

async function resendVerification(req, res, next) {
  try {
    const email = normalizeEmail(req.body?.email);
    if (email) {
      const { users } = require('../models/collections');
      const user = await users().findOne({ email, emailVerificationPending: true });
      if (user) {
        const token = randomBytes(32).toString('hex');
        await users().updateOne({ _id: user._id }, { $set: {
          emailVerificationTokenHash: createHash('sha256').update(token).digest('hex'),
          emailVerificationExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        } });
        await sendVerificationEmail(email, token);
      }
    }
    return res.json({ ok: true, message: 'If verification is needed, a new link has been sent.' });
  } catch (error) {
    return next(error);
  }
}

async function logoutAll(req, res, next) {
  try {
    await require('../models/collections').users().updateOne(
      { _id: req.user._id },
      { $inc: { sessionVersion: 1 }, $set: { updatedAt: new Date().toISOString() } },
    );
    await recordAuthAudit('logout_all', { userId: req.user._id, email: req.user.email });
    return res.json({ ok: true });
  } catch (error) {
    return next(error);
  }
}

function me(req, res) {
  return res.json({ user: publicUser(req.user) });
}

module.exports = { register, login, me, logoutAll, verifyEmail, resendVerification };
