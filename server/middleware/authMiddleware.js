import jwt from "jsonwebtoken";
import User from "../models/User.js";
import DeviceSession from "../models/DeviceSession.js";

export const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ message: "Not authorized, token missing" });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (decoded.sessionId) {
      const session = await DeviceSession.findOne({ _id: decoded.sessionId, user: decoded.id, active: true });
      if (!session) return res.status(401).json({ message: "This device session has been disconnected. Please sign in again.", code: "DEVICE_SESSION_REVOKED" });
      session.lastSeenAt = new Date();
      await session.save();
      req.deviceSession = session;
    }
    const user = await User.findById(decoded.id).select("-password");
    if (!user || !user.isActive) {
      return res.status(401).json({ message: "User not found or deactivated" });
    }
    if (user.emailVerified === false) {
      return res.status(403).json({ message: "Verify your email before using the portal", code: "EMAIL_NOT_VERIFIED" });
    }

    req.user = user;
    next();
  } catch (error) {
    return res
      .status(401)
      .json({ message: "Not authorized, invalid or expired token" });
  }
};
