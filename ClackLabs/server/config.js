require('dotenv').config();

const path = require('path');

const PORT = Number(process.env.PORT || 5000);
const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/';
const dbName = process.env.MONGODB_DB || 'clacklabs';
const isProduction = process.env.NODE_ENV === 'production';
const JWT_SECRET = process.env.JWT_SECRET || (isProduction ? '' : 'clacklabs-local-dev-secret');
const JWT_EXPIRES_IN = isProduction ? '1h' : (process.env.JWT_EXPIRES_IN || '7d');
const corsOrigins = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
const requireEmailVerification = isProduction || process.env.REQUIRE_EMAIL_VERIFICATION === 'true';
const uploadDir = path.join(__dirname, 'uploads');

module.exports = {
  PORT,
  uri,
  dbName,
  JWT_SECRET,
  JWT_EXPIRES_IN,
  isProduction,
  corsOrigins,
  requireEmailVerification,
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  uploadDir,
};
