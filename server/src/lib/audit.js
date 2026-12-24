import { db, schema } from '../db/index.js';
import { milestoneFromAudit } from '../services/eventService.js';

// Records an audit entry. `tx` lets callers include the audit row in their transaction.
export async function audit(req, { action, entityType, entityId, before, after, reason }, tx = db) {
  await tx.insert(schema.auditLogs).values({
    companyId: req.companyId,
    userId: req.user?.id ?? null,
    actorType: req.user ? 'user' : (req.owner ? 'owner' : 'system'),
    action, entityType, entityId: entityId ?? null,
    before: before ?? null, after: after ?? null, reason: reason ?? null,
    ip: req.ip,
  });
  milestoneFromAudit(req, req.companyId, action); // first compound / plan / owner / wash / SMS … for the platform activity log
}

export async function systemAudit(companyId, { action, entityType, entityId, before, after, reason }, tx = db) {
  await tx.insert(schema.auditLogs).values({ companyId, actorType: 'system', action, entityType, entityId: entityId ?? null, before: before ?? null, after: after ?? null, reason: reason ?? null });
}
