'use strict';

const { AuditLog } = require('../models');

/**
 * Writes an immutable append-only record to AuditLog.
 * Never stores secrets or password hashes.
 */
async function recordAudit({
  actor,
  req,
  action,
  entityType,
  entityId = '',
  summary,
  beforeSnapshot = null,
  afterSnapshot = null,
}) {
  try {
    await AuditLog.create({
      actorId: actor?._id || actor?.id || null,
      actorEmail: actor?.email || 'system',
      actorRole: actor?.role || 'system',
      action,
      entityType,
      entityId: entityId ? String(entityId) : '',
      summary: String(summary || action).slice(0, 500),
      beforeSnapshot,
      afterSnapshot,
      ipAddress: req?.ip || '',
      userAgent: req?.get ? String(req.get('user-agent') || '').slice(0, 300) : '',
    });
  } catch (err) {
    console.error('[audit] Failed to write AuditLog entry:', err.message);
  }
}

module.exports = {
  recordAudit,
};
