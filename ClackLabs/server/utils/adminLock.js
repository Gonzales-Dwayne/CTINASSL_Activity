const { randomUUID } = require('crypto');
const { collection } = require('../models/collections');

async function withAdminAccountLock(task) {
  const locks = collection('admin_locks');
  const lockId = 'admin-account-safety';
  const owner = randomUUID();
  const deadline = Date.now() + 5000;
  await locks.updateOne({ _id: lockId }, { $setOnInsert: { expiresAt: new Date(0) } }, { upsert: true });

  let acquired = false;
  while (!acquired && Date.now() < deadline) {
    const now = new Date();
    const lock = await locks.findOneAndUpdate(
      { _id: lockId, $or: [{ expiresAt: { $lte: now } }, { owner }] },
      { $set: { owner, expiresAt: new Date(Date.now() + 30000) } },
      { returnDocument: 'after' },
    );
    acquired = Boolean(lock);
    if (!acquired) await new Promise((resolve) => setTimeout(resolve, 100));
  }
  if (!acquired) throw new Error('Administrator account changes are busy. Please retry.');

  try {
    return await task();
  } finally {
    await locks.updateOne({ _id: lockId, owner }, { $set: { expiresAt: new Date(0) }, $unset: { owner: '' } });
  }
}

module.exports = { withAdminAccountLock };
