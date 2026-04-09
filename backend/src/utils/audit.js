const { db } = require('../db');
const logger = require('./logger');

/**
 * Append-only audit row for sensitive admin actions (forensics / compliance).
 * Never throws to the client — failures are logged.
 */
async function auditLog(req, { action, resourceType, resourceId, metadata }) {
  try {
    await db('audit_logs').insert({
      actor_user_id: req.user?.id ?? null,
      action,
      resource_type: resourceType,
      resource_id: resourceId != null ? Number(resourceId) : null,
      metadata: metadata != null ? JSON.stringify(metadata) : null,
      ip: req.ip || null,
      user_agent: (req.get('user-agent') || '').slice(0, 512) || null,
    });
  } catch (err) {
    logger.warn({ err, action, resourceType }, 'audit_log insert failed');
  }
}

module.exports = { auditLog };
