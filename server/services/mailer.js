import nodemailer from "nodemailer";
import { createHash, randomBytes } from "node:crypto";
import User from "../models/User.js";

export function mailConfigurationStatus() {
  const missing = ["MAIL_HOST", "MAIL_USER", "MAIL_PASSWORD", "MAIL_FROM"].filter((key) => !process.env[key]?.trim());
  if (!process.env.MAIL_PORT?.trim()) missing.push("MAIL_PORT");
  for (const key of ["MAIL_HOST", "MAIL_USER", "MAIL_PASSWORD", "MAIL_FROM"]) {
    const value = process.env[key]?.trim() || "";
    if (value && /example\.com|your-|replace-with|smtp\.example/i.test(value) && !missing.includes(key)) missing.push(key);
  }
  return { configured: missing.length === 0, missing };
}

export function createMailTransport() {
  const status = mailConfigurationStatus();
  if (!status.configured) throw new Error(`Configure ${status.missing.join(", ")} in the project .env.local to enable email broadcasts`);
  const port = Number(process.env.MAIL_PORT);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("MAIL_PORT must be a valid TCP port");
  return nodemailer.createTransport({
    host: process.env.MAIL_HOST.trim(),
    port,
    secure: String(process.env.MAIL_SECURE).toLowerCase() === "true",
    auth: { user: process.env.MAIL_USER.trim(), pass: process.env.MAIL_PASSWORD },
    connectionTimeout: 12000,
    greetingTimeout: 12000,
    socketTimeout: 30000,
  });
}

export async function sendEmailVerification(user) {
  const token = randomBytes(32).toString("hex");
  user.emailVerified = false;
  user.emailVerificationTokenHash = createHash("sha256").update(token).digest("hex");
  user.emailVerificationExpiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  user.emailVerificationSentAt = new Date();
  await user.save();

  const verifyUrl = new URL("/verify-email", process.env.FRONTEND_URL || "http://localhost:3000");
  verifyUrl.searchParams.set("token", token);
  const transport = createMailTransport();
  await transport.sendMail({
    from: process.env.MAIL_FROM.trim(),
    to: user.email,
    subject: "Verify your Student Portal email",
    text: `Hello ${user.name},\n\nVerify your email address to activate your Student Portal sign-in:\n${verifyUrl.toString()}\n\nThis link expires in 24 hours. If you did not expect this message, you can ignore it.`,
  });
  return true;
}

export async function verifyEmailToken(token) {
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const user = await User.findOne({
    emailVerificationTokenHash: tokenHash,
    emailVerificationExpiresAt: { $gt: new Date() },
  }).select("+emailVerificationTokenHash +emailVerificationExpiresAt");
  if (!user) return null;

  user.emailVerified = true;
  user.emailVerificationTokenHash = undefined;
  user.emailVerificationExpiresAt = undefined;
  user.emailVerificationSentAt = null;
  await user.save();
  return user;
}
