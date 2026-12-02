require('dotenv').config();

const bcrypt = require('bcryptjs');
const { MongoClient } = require('mongodb');
const { uri, dbName } = require('../config');
const { normalizeEmail } = require('../utils/helpers');

async function main() {
  const [, , rawEmail, ...nameParts] = process.argv;
  const password = process.env.CLACKLABS_ADMIN_PASSWORD || '';
  const email = normalizeEmail(rawEmail);
  const name = nameParts.join(' ').trim();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Set CLACKLABS_ADMIN_PASSWORD securely, then run: npm run admin:bootstrap -- <email> [name]');
  }
  if (!password || password.length < 8 || Buffer.byteLength(password, 'utf8') > 72) {
    throw new Error('Password must be between 8 and 72 bytes.');
  }

  const client = new MongoClient(uri);
  try {
    await client.connect();
    const users = client.db(dbName).collection('users');
    const now = new Date();
    const passwordHash = await bcrypt.hash(password, 10);
    const result = await users.updateOne(
      { email },
      {
        $set: {
          role: 'admin',
          passwordHash,
          updatedAt: now,
          passwordChangedAt: now,
          emailVerificationPending: false,
          ...(name ? { name } : {}),
        },
        $inc: { sessionVersion: 1 },
        $setOnInsert: {
          email,
          ...(name ? {} : { name: email.split('@')[0] }),
          cart: [],
          wishlist: [],
          createdAt: now,
        },
      },
      { upsert: true },
    );
    console.log(result.upsertedCount ? 'Administrator account created.' : 'Administrator account updated.');
    console.log(`Email: ${email}`);
  } finally {
    await client.close();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
