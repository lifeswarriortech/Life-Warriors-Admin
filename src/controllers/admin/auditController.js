'use strict';

const { AuditLog } = require('../../models');

async function renderAuditLog(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page || '1', 10));
    const limit = 30;
    const entityType = String(req.query.entityType || '');
    const filter = entityType ? { entityType } : {};

    const [entries, total] = await Promise.all([
      AuditLog.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    const entityTypes = await AuditLog.distinct('entityType');

    res.render('admin/audit-log', {
      pageTitle: 'Audit Log (Immutable)',
      adminSection: 'audit',
      robotsContent: 'noindex, nofollow',
      entries,
      entityTypes,
      selectedEntityType: entityType,
      pagination: {
        page,
        totalPages: Math.max(1, Math.ceil(total / limit)),
        baseUrl: entityType ? `/admin/audit-log?entityType=${encodeURIComponent(entityType)}` : '/admin/audit-log',
      },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  renderAuditLog,
};
