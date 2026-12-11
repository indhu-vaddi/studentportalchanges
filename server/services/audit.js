import AuditLog from "../models/AuditLog.js";

export async function recordAudit({ actor, action, targetEntity, targetId = "", beforeValue = null, afterValue = null }) {
  if (!actor?._id) return;
  await AuditLog.create({
    actorId: actor._id,
    actorRole: actor.role,
    action,
    targetEntity,
    targetId: String(targetId || ""),
    beforeValue,
    afterValue,
  });
}
