import mongoose from "mongoose";
import Broadcast from "../models/Broadcast.js";
import User, { ROLES } from "../models/User.js";
import { createMailTransport, mailConfigurationStatus } from "../services/mailer.js";
import { recordAudit } from "../services/audit.js";
import { emitPortalEvent } from "../services/liveEvents.js";

const audienceRoles = {
  all: Object.values(ROLES),
  students: [ROLES.STUDENT],
  teachers: [ROLES.TEACHER],
  coordinators: [ROLES.COORDINATOR],
  admins: [ROLES.SUPERADMIN, ROLES.ADMIN],
  staff: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.TEACHER, ROLES.COORDINATOR],
};
const audienceNames = Object.keys(audienceRoles);

async function getRecipients(audience) {
  const roles = audienceRoles[audience];
  if (!roles) throw new Error("Choose a valid audience");
  const users = await User.find({ role: { $in: roles }, isActive: true }).select("name email role").sort({ role: 1, name: 1 }).lean();
  const recipients = users.filter((user) => user.email);
  const roleCounts = Object.fromEntries(Object.values(ROLES).map((role) => [role, recipients.filter((user) => user.role === role).length]));
  return { recipients, roleCounts };
}

export async function getBroadcastStatus(req, res) {
  return res.json({ email: mailConfigurationStatus() });
}

export async function previewBroadcast(req, res) {
  try {
    const { audience = "all" } = req.query;
    if (!audienceNames.includes(audience)) return res.status(400).json({ message: "Choose a valid audience" });
    const { recipients, roleCounts } = await getRecipients(audience);
    return res.json({ audience, recipientCount: recipients.length, roleCounts, emailConfigured: mailConfigurationStatus().configured });
  } catch (error) { return res.status(500).json({ message: "Could not preview broadcast recipients", error: error.message }); }
}

export async function listBroadcasts(req, res) {
  try {
    const broadcasts = await Broadcast.find({}).populate("sentBy", "name role").sort({ createdAt: -1 }).limit(50).lean();
    return res.json({ broadcasts });
  } catch (error) { return res.status(500).json({ message: "Could not load broadcast history", error: error.message }); }
}

export async function sendBroadcast(req, res) {
  const subject = String(req.body.subject || "").trim();
  const body = String(req.body.body || "").trim();
  const audience = String(req.body.audience || "");
  const expectedCount = Number(req.body.expectedRecipientCount);
  if (!subject || subject.length > 160 || /[\r\n]/.test(subject)) return res.status(400).json({ message: "Enter a subject up to 160 characters without line breaks" });
  if (!body || body.length > 5000) return res.status(400).json({ message: "Enter a message between 1 and 5,000 characters" });
  if (!audienceNames.includes(audience)) return res.status(400).json({ message: "Choose a valid audience" });
  const mailStatus = mailConfigurationStatus();
  if (!mailStatus.configured) return res.status(503).json({ message: `Email is not configured yet. Add ${mailStatus.missing.join(", ")} to the project .env.local, then restart Next.js.` });

  let broadcast;
  try {
    const { recipients, roleCounts } = await getRecipients(audience);
    if (recipients.length === 0) return res.status(409).json({ message: "There are no active recipients in this audience. Nothing was sent." });
    if (!Number.isInteger(expectedCount) || expectedCount !== recipients.length) return res.status(409).json({ message: "The recipient list changed since preview. Refresh the preview before sending.", recipientCount: recipients.length, roleCounts });

    broadcast = await Broadcast.create({ subject, body, audience, status: "sending", recipientCount: recipients.length, roleCounts, sentBy: req.user._id });
    const transporter = createMailTransport();
    let acceptedCount = 0;
    let rejectedCount = 0;
    const batchSize = 100;
    for (let offset = 0; offset < recipients.length; offset += batchSize) {
      const emailBatch = recipients.slice(offset, offset + batchSize).map((user) => user.email);
      try {
        const result = await transporter.sendMail({
          from: process.env.MAIL_FROM.trim(),
          to: process.env.MAIL_FROM.trim(),
          bcc: emailBatch,
          subject,
          text: body,
        });
        acceptedCount += result.accepted?.length || 0;
        rejectedCount += result.rejected?.length || 0;
      } catch (error) {
        console.error("[broadcast] SMTP delivery failed", {
          code: error.code,
          responseCode: error.responseCode,
          command: error.command,
          message: error.message,
        });
        rejectedCount += emailBatch.length;
        broadcast.status = acceptedCount > 0 ? "partial" : "failed";
        break;
      }
    }
    if (broadcast.status === "sending") broadcast.status = rejectedCount > 0 ? (acceptedCount > 0 ? "partial" : "failed") : "sent";
    broadcast.acceptedCount = acceptedCount;
    broadcast.rejectedCount = rejectedCount;
    broadcast.sentAt = new Date();
    await broadcast.save();
    await recordAudit({ actor: req.user, action: "broadcast.sent", targetEntity: "Broadcast", targetId: broadcast._id, afterValue: { subject, audience, status: broadcast.status, recipientCount: recipients.length, acceptedCount, rejectedCount } });
    if (acceptedCount > 0) emitPortalEvent("broadcast:sent", { broadcastId: String(broadcast._id), audience, recipientCount: acceptedCount });
    const statusCode = broadcast.status === "sent" ? 201 : acceptedCount ? 207 : 502;
    return res.status(statusCode).json({ message: broadcast.status === "sent" ? "Broadcast email sent" : acceptedCount ? "Some emails were sent; the remaining deliveries failed" : "Email delivery failed. No recipients were accepted.", broadcast: await broadcast.populate("sentBy", "name role") });
  } catch (error) {
    console.error("[broadcast] Could not complete email send", {
      code: error.code,
      responseCode: error.responseCode,
      command: error.command,
      message: error.message,
    });
    if (broadcast) {
      broadcast.status = "failed";
      await broadcast.save().catch(() => {});
      await recordAudit({ actor: req.user, action: "broadcast.failed", targetEntity: "Broadcast", targetId: broadcast._id, afterValue: { subject, audience, recipientCount: broadcast.recipientCount } }).catch(() => {});
    }
    return res.status(502).json({ message: "Could not deliver the broadcast email. Check SMTP settings and try again." });
  }
}
