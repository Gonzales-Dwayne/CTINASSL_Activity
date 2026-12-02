const { collection } = require('../models/collections');

async function recordAdminAudit(req, action, targetType, targetId, details = {}) {
  await collection('admin_audit').insertOne({
    actorId: req.user._id,
    actorEmail: req.user.email,
    action,
    targetType,
    targetId: String(targetId),
    details,
    createdAt: new Date(),
  });
}

module.exports = { recordAdminAudit };
