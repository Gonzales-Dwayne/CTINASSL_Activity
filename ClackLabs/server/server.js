require('dotenv').config();
const { PORT, dbName, JWT_SECRET, isProduction, corsOrigins, frontendUrl } = require('./config');
const { connectDatabase } = require('./db');
const app = require('./app');

async function start() {
  if (isProduction && Buffer.byteLength(JWT_SECRET, 'utf8') < 32) {
    throw new Error('Production requires JWT_SECRET with at least 32 bytes.');
  }
  if (isProduction && corsOrigins.length === 0) {
    throw new Error('Production requires an explicit CORS_ORIGINS allowlist.');
  }
  if (isProduction && corsOrigins.some((origin) => {
    try { return new URL(origin).protocol !== 'https:'; } catch { return true; }
  })) {
    throw new Error('Every production CORS_ORIGINS entry must be a valid HTTPS origin.');
  }
  if (isProduction && !frontendUrl.startsWith('https://')) {
    throw new Error('Production FRONTEND_URL must use HTTPS.');
  }
  if (isProduction && (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS)) {
    throw new Error('Production email verification requires SMTP_HOST, SMTP_USER, and SMTP_PASS.');
  }
  const db = await connectDatabase();

  try {
    await db.collection('products').createIndex({ slug: 1 }, { unique: true });
    await db.collection('users').createIndex({ email: 1 }, { unique: true });
    await db.collection('carts').createIndex({ userId: 1 }, { unique: true });
    await db.collection('wishlists').createIndex({ userId: 1 }, { unique: true });
    await db.collection('orders').createIndex({ orderNumber: 1 }, { unique: true });
    await db.collection('admin_audit').createIndex({ targetType: 1, targetId: 1, createdAt: -1 });
    await db.collection('auth_audit').createIndex({ createdAt: -1 });
  } catch (error) {
    console.warn('Could not create account indexes:', error.message);
  }

  if (!process.env.JWT_SECRET) {
    console.warn('JWT_SECRET is not set; using the local development secret.');
  }

  app.listen(PORT, () => {
    console.log(`ClackLabs API running at http://localhost:${PORT}`);
    console.log(`MongoDB connected: ${process.env.MONGODB_URI || 'mongodb://localhost:27017/'} (database: ${dbName})`);
  });
}

start().catch((error) => {
  console.error('Failed to start ClackLabs API:', error);
  process.exit(1);
});
