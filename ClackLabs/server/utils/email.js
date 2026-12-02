const nodemailer = require('nodemailer');
const { frontendUrl, isProduction } = require('../config');

async function sendVerificationEmail(to, token) {
  const verifyUrl = `${frontendUrl.replace(/\/$/, '')}/#/verify-email?token=${encodeURIComponent(token)}`;
  if (!process.env.SMTP_HOST) {
    if (isProduction) throw new Error('Email verification mail is not configured.');
    console.info(`Development email verification link for ${to}: ${verifyUrl}`);
    return;
  }

  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transport.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject: 'Verify your ClackLabs email',
    text: `Verify your email within 24 hours: ${verifyUrl}`,
    html: `<p>Verify your ClackLabs email within 24 hours:</p><p><a href="${verifyUrl}">Verify email</a></p>`,
  });
}

module.exports = { sendVerificationEmail };
