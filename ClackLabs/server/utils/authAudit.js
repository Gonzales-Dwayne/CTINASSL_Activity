const { collection } = require('../models/collections');

async function recordAuthAudit(action, { userId = null, email = null, outcome = 'success' } = {}) {
  await collection('auth_audit').insertOne({ action, userId, email, outcome, createdAt: new Date() });
}

module.exports = { recordAuthAudit };
