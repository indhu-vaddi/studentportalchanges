import { ROLES } from "../models/User.js";

export const ALLOWED_CREATIONS = Object.freeze({
  [ROLES.SUPERADMIN]: [ROLES.ADMIN, ROLES.COORDINATOR],
  [ROLES.ADMIN]: [ROLES.COORDINATOR],
  [ROLES.TEACHER]: [],
  [ROLES.COORDINATOR]: [ROLES.TEACHER, ROLES.STUDENT],
  [ROLES.STUDENT]: [],
});

// Higher number = higher authority
export const ROLE_RANK = Object.freeze({
  [ROLES.SUPERADMIN]: 5,
  [ROLES.ADMIN]: 4,
  [ROLES.COORDINATOR]: 3,
  [ROLES.TEACHER]: 2,
  [ROLES.STUDENT]: 1,
});

export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Forbidden: you do not have permission for this action",
      });
    }
    next();
  };
};
