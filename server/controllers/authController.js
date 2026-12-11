import jwt from "jsonwebtoken";
import User, { ROLES } from "../models/User.js";
import DeviceSession from "../models/DeviceSession.js";
import { mailConfigurationStatus, sendEmailVerification, verifyEmailToken } from "../services/mailer.js";

const generateToken = (id, role, sessionId) => {
  return jwt.sign({ id, role, sessionId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

// @route   POST /api/auth/login
export const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res
        .status(400)
        .json({ message: "Email and password are required" });
    }

    const user = await User.findOne({
      email: email.toLowerCase().trim(),
    }).select("+password");
    if (!user || !(await user.matchPassword(password))) {
      return res.status(401).json({ message: "Invalid email or password" });
    }

    if (!user.isActive) {
      return res
        .status(403)
        .json({ message: "Account is deactivated. Contact administrator." });
    }

    if (user.emailVerified === false) {
      return res.status(403).json({
        message: "Verify your email before signing in. Use the resend option if you need a new link.",
        code: "EMAIL_NOT_VERIFIED",
      });
    }

    const deviceId = String(req.body.deviceId || "").trim().slice(0, 120);
    if (deviceId && user.role === ROLES.STUDENT) {
      const existing = await DeviceSession.findOne({ user: user._id, deviceId, active: true });
      const activeCount = await DeviceSession.countDocuments({ user: user._id, active: true });
      if (!existing && activeCount >= 2) return res.status(403).json({ message: "This account is already connected to two devices. Disconnect one device before signing in here.", code: "DEVICE_LIMIT_REACHED" });
      const session = await DeviceSession.findOneAndUpdate(
        { user: user._id, deviceId },
        { $set: { deviceLabel: String(req.body.deviceLabel || "Unknown device").slice(0, 120), active: true, lastSeenAt: new Date() } },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      );
      const token = generateToken(user._id, user.role, String(session._id));
      return res.status(200).json({ message: "Login successful", token, user: { id: user._id, name: user.name, email: user.email, role: user.role, isActive: user.isActive, emailVerified: user.emailVerified !== false } });
    }
    const token = generateToken(user._id, user.role);

    return res.status(200).json({
      message: "Login successful",
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        isActive: user.isActive,
        emailVerified: user.emailVerified !== false,
      },
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Server error during login", error: error.message });
  }
};

export const verifyEmail = async (req, res) => {
  try {
    const token = String(req.body.token || "").trim();
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      return res.status(400).json({ message: "This verification link is invalid or expired. Request a new one." });
    }
    const user = await verifyEmailToken(token);
    if (!user) return res.status(400).json({ message: "This verification link is invalid or expired. Request a new one." });
    return res.json({ message: "Email verified. You can now sign in." });
  } catch (error) {
    return res.status(500).json({ message: "Could not verify this email. Please try again." });
  }
};

export const resendVerification = async (req, res) => {
  const genericMessage = "If this account needs verification, a new link will be sent to its email address.";
  try {
    const email = String(req.body.email || "").toLowerCase().trim();
    if (!email) return res.status(400).json({ message: "Enter your email address first." });
    const user = await User.findOne({ email }).select("+emailVerificationSentAt");
    if (!user || user.emailVerified !== false) return res.json({ message: genericMessage });

    const lastSent = user.emailVerificationSentAt?.getTime() || 0;
    if (Date.now() - lastSent < 60_000) return res.json({ message: genericMessage });
    if (!mailConfigurationStatus().configured) {
      return res.status(503).json({ message: "Email verification is temporarily unavailable. Ask the portal administrator to check email settings." });
    }

    try {
      await sendEmailVerification(user);
    } catch (error) {
      console.error("[auth] Verification email could not be sent", {
        code: error.code,
        responseCode: error.responseCode,
        command: error.command,
        message: error.message,
      });
      return res.status(503).json({ message: "Email verification is temporarily unavailable. Ask the portal administrator to check email settings." });
    }
    return res.json({ message: genericMessage });
  } catch (error) {
    return res.status(500).json({ message: "Could not request an email verification link." });
  }
};

// @route   GET /api/auth/me
export const getMe = async (req, res) => {
  return res.status(200).json({ user: req.user });
};


export const logout = async (req, res) => {
  if (req.deviceSession) {
    req.deviceSession.active = false;
    await req.deviceSession.save();
  }
  return res.json({ message: "Signed out successfully" });
};
