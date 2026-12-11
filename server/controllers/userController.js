import mongoose from "mongoose";
import User, { ROLES } from "../models/User.js";
import Course from "../models/Course.js";
import Submission from "../models/Submission.js";
import Attendance from "../models/Attendance.js";
import { ALLOWED_CREATIONS, ROLE_RANK } from "../middleware/roleMiddleware.js";
import { recordAudit } from "../services/audit.js";
import { emitPortalEvent } from "../services/liveEvents.js";
import { mailConfigurationStatus, sendEmailVerification } from "../services/mailer.js";
import { DELEGABLE_PERMISSIONS, PERMISSION_VALUES, effectivePermissions, hasPermission, PERMISSIONS } from "../middleware/permissions.js";

const profileFields = ["employeeOrRollId", "department", "designation", "joiningDate", "employmentStatus", "emergencyContact", "academicYear", "semesterOrTerm", "feeStructureId", "admissionStatus", "assignedDepartments", "assignedBatches", "maxWeeklyLoadHours", "lowAttendanceThreshold", "subjectsTaught", "assignedSections", "weeklyPeriodsCount", "officeHours", "rollNumber", "batchOrSection", "semester", "cgpaOrPercentage", "mentorTeacherId", "feeStatus"];
const auditUser = (user) => ({ id: String(user._id), name: user.name, email: user.email, emailVerified: user.emailVerified, role: user.role, isActive: user.isActive, employmentStatus: user.employmentStatus, employeeOrRollId: user.employeeOrRollId, department: user.department, admissionStatus: user.admissionStatus });

async function coordinatorCanManageUser(coordinator, target) {
  if (![ROLES.TEACHER, ROLES.STUDENT].includes(target.role)) return false;
  const courseMatch = target.role === ROLES.TEACHER
    ? await Course.exists({ coordinator: coordinator._id, teacher: target._id })
    : await Course.exists({ coordinator: coordinator._id, students: target._id });
  const departmentMatch = coordinator.assignedDepartments?.length && target.department && coordinator.assignedDepartments.includes(target.department);
  const batchMatch = target.role === ROLES.STUDENT && coordinator.assignedBatches?.length && target.batchOrSection && coordinator.assignedBatches.includes(target.batchOrSection);
  const sectionMatch = target.role === ROLES.TEACHER && coordinator.assignedBatches?.length && target.assignedSections?.some((section) => coordinator.assignedBatches.includes(section));
  return Boolean(courseMatch || departmentMatch || batchMatch || sectionMatch);
}

// @route   POST /api/users
// Superadmin can create: admin, teacher, coordinator
// Admin can create: teacher, coordinator
export const createUser = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;
    const normalizedRole = role?.toLowerCase().trim();

    if (!name || !email || !password || !normalizedRole) {
      return res
        .status(400)
        .json({ message: "name, email, password, and role are required" });
    }

    const allowedForCaller = ALLOWED_CREATIONS[req.user.role] || [];
    if (!allowedForCaller.includes(normalizedRole)) {
      return res.status(403).json({
        message: `Role '${req.user.role}' is not allowed to create user with role '${normalizedRole}'`,
      });
    }
    if (req.user.role === ROLES.COORDINATOR && !hasPermission(req.user, normalizedRole === ROLES.TEACHER ? PERMISSIONS.MANAGE_TEACHERS : PERMISSIONS.MANAGE_STUDENTS)) return res.status(403).json({ message: "You do not have permission to create this account type." });
    if (req.user.role === ROLES.ADMIN && normalizedRole === ROLES.COORDINATOR && !hasPermission(req.user, PERMISSIONS.MANAGE_PERMISSIONS)) return res.status(403).json({ message: "You do not have permission to onboard coordinators." });

    const normalizedEmail = email.toLowerCase().trim();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res
        .status(409)
        .json({ message: "A user with this email already exists" });
    }

    if (req.user.role === ROLES.COORDINATOR) {
      const departments = req.user.assignedDepartments || [];
      const batches = req.user.assignedBatches || [];
      const teacherDepartmentMatch = departments.length && departments.includes(req.body.department);
      const teacherSectionMatch = batches.length && Array.isArray(req.body.assignedSections) && req.body.assignedSections.some((section) => batches.includes(section));
      if (normalizedRole === ROLES.TEACHER && !(teacherDepartmentMatch || teacherSectionMatch)) {
        return res.status(403).json({ message: "Set this coordinator's department scope before adding a teacher." });
      }
      if (normalizedRole === ROLES.STUDENT && !((req.body.batchOrSection && batches.includes(req.body.batchOrSection)) || (req.body.department && departments.includes(req.body.department)))) {
        return res.status(403).json({ message: "Student must belong to one of this coordinator's assigned batches or departments." });
      }
    }

    const newUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: normalizedRole,
      emailVerified: false,
      createdBy: req.user._id,
      ...Object.fromEntries(profileFields.filter((key) => req.body[key] !== undefined).map((key) => [key, req.body[key]])),
      ...(req.body.employmentStatus === "suspended" ? { isActive: false } : {}),
    });
    let verificationMessage = "A verification email was sent to the new user.";
    if (mailConfigurationStatus().configured) {
      try {
        await sendEmailVerification(newUser);
      } catch (mailError) {
        verificationMessage = "Account created, but the verification email could not be sent. Check SMTP settings and resend it from the login page.";
        console.error("[users] Verification email could not be sent", {
          code: mailError.code,
          responseCode: mailError.responseCode,
          command: mailError.command,
          message: mailError.message,
        });
      }
    } else {
      verificationMessage = "Account created. Configure email settings, then resend its verification link from the login page.";
    }
    await recordAudit({ actor: req.user, action: "user.created", targetEntity: "User", targetId: newUser._id, afterValue: auditUser(newUser) });
    emitPortalEvent("user:updated", { userId: String(newUser._id), role: newUser.role });

    return res.status(201).json({
      message: verificationMessage,
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        isActive: newUser.isActive,
        emailVerified: newUser.emailVerified,
        createdBy: newUser.createdBy,
        createdAt: newUser.createdAt,
        ...Object.fromEntries(profileFields.map((key) => [key, newUser[key]])),
      },
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Failed to create user", error: error.message });
  }
};

// @route   GET /api/users
// Superadmin sees all users; Admin sees teacher and coordinator users
export const getUsers = async (req, res) => {
  try {
    let filter = {};
    if (req.user.role === ROLES.COORDINATOR) {
      const courses = await Course.find({ coordinator: req.user._id }).select("teacher students").lean();
      const courseUserIds = [...new Set(courses.flatMap((course) => [String(course.teacher), ...course.students.map(String)]))];
      const scope = [];
      if (req.user.assignedDepartments?.length) scope.push({ department: { $in: req.user.assignedDepartments } });
      if (req.user.assignedBatches?.length) scope.push({ batchOrSection: { $in: req.user.assignedBatches } });
      if (courseUserIds.length) scope.push({ _id: { $in: courseUserIds } });
      filter = { role: { $in: [ROLES.TEACHER, ROLES.STUDENT] }, ...(scope.length ? { $or: scope } : { _id: { $in: [] } }) };
    }

    const users = await User.find(filter)
      .select("-password")
      .populate("createdBy", "name email role")
      .sort({ createdAt: -1 });

    return res.status(200).json({ count: users.length, users });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Failed to fetch users", error: error.message });
  }
};

// @route   PUT /api/users/:id
// Superadmin can edit admin, teacher, coordinator (and self)
// Admin can edit teacher and coordinator (not superadmin or other admins)
export const updateUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const targetUser = await User.findById(id).select("+password");
    if (!targetUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const isSelf = targetUser._id.toString() === req.user._id.toString();
    const allowedForCaller = ALLOWED_CREATIONS[req.user.role] || [];

    // Non-admin roles can use this endpoint only for their own profile.
    // Managers can edit only account types in their explicit role scope.
    if (!isSelf && !allowedForCaller.includes(targetUser.role)) {
      return res.status(403).json({
        message: "Forbidden: insufficient role privileges to modify this user",
      });
    }
    if (req.user.role === ROLES.COORDINATOR && !isSelf && !(await coordinatorCanManageUser(req.user, targetUser))) {
      return res.status(403).json({ message: "This user is outside your assigned department, batch, or classes." });
    }
    if (req.user.role === ROLES.COORDINATOR && !isSelf && !hasPermission(req.user, targetUser.role === ROLES.TEACHER ? PERMISSIONS.MANAGE_TEACHERS : PERMISSIONS.MANAGE_STUDENTS)) return res.status(403).json({ message: "You do not have permission to manage this account type." });

    const beforeValue = auditUser(targetUser);
    const { name, email, password, currentPassword, role, isActive } = req.body;

    if (role !== undefined) {
      const nextRole = role.toLowerCase().trim();
      if (req.user.role === ROLES.COORDINATOR && nextRole !== targetUser.role) {
        return res.status(403).json({ message: "Coordinators cannot change account roles." });
      }
      if (isSelf && nextRole !== targetUser.role) {
        return res
          .status(400)
          .json({ message: "You cannot change your own role" });
      }
      if (!isSelf && !allowedForCaller.includes(nextRole)) {
        return res.status(403).json({
          message: `Role '${req.user.role}' cannot assign role '${nextRole}'`,
        });
      }
      if (nextRole !== targetUser.role) {
        const assignedCourse = targetUser.role === ROLES.TEACHER
          ? await Course.exists({ teacher: targetUser._id })
          : targetUser.role === ROLES.COORDINATOR
            ? await Course.exists({ coordinator: targetUser._id })
            : null;
        if (assignedCourse) return res.status(409).json({ message: "Reassign this user's courses before changing their role" });
        if (targetUser.role === ROLES.STUDENT) {
          const hasLearningRecords = await Promise.all([
            Submission.exists({ student: targetUser._id }),
            Attendance.exists({ student: targetUser._id }),
          ]);
          if (hasLearningRecords.some(Boolean)) return res.status(409).json({ message: "This student has learning records; deactivate the account instead of changing its role" });
          await Course.updateMany({ students: targetUser._id }, { $pull: { students: targetUser._id } });
        }
      }
      targetUser.role = nextRole;
    }

    if (name !== undefined) targetUser.name = name.trim();

    let emailChanged = false;
    if (email !== undefined) {
      const normalizedEmail = email.toLowerCase().trim();
      const duplicate = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: targetUser._id },
      });
      if (duplicate) {
        return res
          .status(409)
          .json({ message: "Email already in use by another account" });
      }
      emailChanged = normalizedEmail !== targetUser.email;
      targetUser.email = normalizedEmail;
      if (emailChanged) {
        targetUser.emailVerified = false;
        targetUser.emailVerificationTokenHash = undefined;
        targetUser.emailVerificationExpiresAt = undefined;
        targetUser.emailVerificationSentAt = null;
      }
    }

    if (typeof isActive === "boolean" && !isSelf) {
      targetUser.isActive = isActive;
    }

    if (password) {
      if (isSelf) {
        if (!currentPassword) {
          return res.status(400).json({ message: "Current password is required to change your password" });
        }
        if (!(await targetUser.matchPassword(currentPassword))) {
          return res.status(401).json({ message: "Current password is incorrect" });
        }
      }
      targetUser.password = password; // Pre-save hook hashes it
    }

    const mayManageProfiles = [ROLES.SUPERADMIN, ROLES.ADMIN].includes(req.user.role) || (req.user.role === ROLES.COORDINATOR && !isSelf && [ROLES.TEACHER, ROLES.STUDENT].includes(targetUser.role));
    for (const key of profileFields) {
      if (req.body[key] !== undefined && (mayManageProfiles || (isSelf && key === "emergencyContact"))) targetUser[key] = req.body[key];
    }
    if (req.user.role === ROLES.COORDINATOR && !isSelf && !(await coordinatorCanManageUser(req.user, targetUser))) return res.status(403).json({ message: "Updated profile would move this account outside your assigned scope." });
    if (mayManageProfiles && req.body.employmentStatus === "suspended") targetUser.isActive = false;
    else if (mayManageProfiles && beforeValue.employmentStatus === "suspended" && req.body.employmentStatus === "active" && req.body.isActive === undefined) targetUser.isActive = true;
    if (req.body.mentorTeacherId) {
      const mentor = await User.findOne({ _id: req.body.mentorTeacherId, role: ROLES.TEACHER, isActive: true }).select("_id");
      if (!mentor) return res.status(400).json({ message: "Mentor must be an active teacher" });
    }

    await targetUser.save();
    let verificationMessage = "User updated successfully";
    if (emailChanged) {
      verificationMessage = "Email updated. The user must verify the new email before signing in.";
      if (mailConfigurationStatus().configured) {
        try {
          await sendEmailVerification(targetUser);
          verificationMessage = "Email updated and a verification link was sent to the new address.";
        } catch (mailError) {
          console.error("[users] Verification email could not be sent", {
            code: mailError.code,
            responseCode: mailError.responseCode,
            command: mailError.command,
            message: mailError.message,
          });
        }
      }
    }
    await recordAudit({ actor: req.user, action: beforeValue.role !== targetUser.role ? "user.role.changed" : "user.updated", targetEntity: "User", targetId: targetUser._id, beforeValue, afterValue: auditUser(targetUser) });
    emitPortalEvent("user:updated", { userId: String(targetUser._id), role: targetUser.role });

    return res.status(200).json({
      message: verificationMessage,
      user: {
        id: targetUser._id,
        name: targetUser.name,
        email: targetUser.email,
        role: targetUser.role,
        isActive: targetUser.isActive,
        emailVerified: targetUser.emailVerified,
        updatedAt: targetUser.updatedAt,
        ...Object.fromEntries(profileFields.map((key) => [key, targetUser[key]])),
      },
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Failed to update user", error: error.message });
  }
};

// @route   DELETE /api/users/:id
// Superadmin can delete admin, teacher, coordinator (not self)
// Admin can delete teacher and coordinator
export const deleteUser = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: "Invalid user ID" });
    }

    const targetUser = await User.findById(id);
    if (!targetUser) {
      return res.status(404).json({ message: "User not found" });
    }

    const allowedForCaller = ALLOWED_CREATIONS[req.user.role] || [];
    if (!allowedForCaller.includes(targetUser.role)) {
      return res.status(403).json({ message: "Your role cannot remove this account type." });
    }
    if (req.user.role === ROLES.COORDINATOR && !hasPermission(req.user, targetUser.role === ROLES.TEACHER ? PERMISSIONS.MANAGE_TEACHERS : PERMISSIONS.MANAGE_STUDENTS)) return res.status(403).json({ message: "You do not have permission to remove this account type." });
    if (req.user.role === ROLES.COORDINATOR && !(await coordinatorCanManageUser(req.user, targetUser))) {
      return res.status(403).json({ message: "This user is outside your assigned department, batch, or classes." });
    }

    if (targetUser._id.toString() === req.user._id.toString()) {
      return res
        .status(400)
        .json({ message: "You cannot delete your own account" });
    }

    const callerRank = ROLE_RANK[req.user.role];
    const targetRank = ROLE_RANK[targetUser.role];

    if (callerRank <= targetRank) {
      return res.status(403).json({
        message: "Forbidden: insufficient role privileges to delete this user",
      });
    }

    if ([ROLES.TEACHER, ROLES.COORDINATOR].includes(targetUser.role)) {
      const assignedCourse = targetUser.role === ROLES.TEACHER
        ? await Course.exists({ teacher: targetUser._id })
        : await Course.exists({ coordinator: targetUser._id });
      if (assignedCourse) return res.status(409).json({ message: "Reassign this user's courses before deleting the account" });
    }
    if (targetUser.role === ROLES.STUDENT) {
      const hasLearningRecords = await Promise.all([
        Submission.exists({ student: targetUser._id }),
        Attendance.exists({ student: targetUser._id }),
      ]);
      if (hasLearningRecords.some(Boolean)) return res.status(409).json({ message: "This student has learning records; deactivate the account instead of deleting it" });
      await Course.updateMany({ students: targetUser._id }, { $pull: { students: targetUser._id } });
    }

    const beforeValue = auditUser(targetUser);
    await targetUser.deleteOne();
    await recordAudit({ actor: req.user, action: "user.deleted", targetEntity: "User", targetId: targetUser._id, beforeValue });
    emitPortalEvent("user:updated", { userId: String(targetUser._id), deleted: true });

    return res.status(200).json({
      message: "User deleted successfully",
      deletedUserId: targetUser._id,
    });
  } catch (error) {
    return res
      .status(500)
      .json({ message: "Failed to delete user", error: error.message });
  }
};

export const updateUserPermissions = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) return res.status(400).json({ message: "Invalid user ID" });
    const target = await User.findById(req.params.id);
    if (!target) return res.status(404).json({ message: "User not found" });
    const manageableTargets = req.user.role === ROLES.SUPERADMIN
      ? [ROLES.ADMIN, ROLES.COORDINATOR, ROLES.TEACHER]
      : [ROLES.COORDINATOR, ROLES.TEACHER];
    if (!manageableTargets.includes(target.role)) return res.status(403).json({ message: "You cannot configure permissions for this account type." });
    if (!Array.isArray(req.body.permissions) || req.body.permissions.some((permission) => !PERMISSION_VALUES.includes(permission))) {
      return res.status(400).json({ message: "Choose permissions from the supported permission list." });
    }
    const permittedToGrant = req.user.role === ROLES.SUPERADMIN ? PERMISSION_VALUES : DELEGABLE_PERMISSIONS;
    const rolePermissions = target.role === ROLES.ADMIN ? PERMISSION_VALUES : target.role === ROLES.COORDINATOR ? DELEGABLE_PERMISSIONS : [PERMISSIONS.MANAGE_ATTENDANCE, PERMISSIONS.MANAGE_ASSIGNMENTS, PERMISSIONS.GRADE_ASSIGNMENTS, PERMISSIONS.VIEW_REPORTS];
    if (req.body.permissions.some((permission) => !permittedToGrant.includes(permission) || !rolePermissions.includes(permission))) {
      return res.status(403).json({ message: "You cannot grant one or more selected permissions." });
    }
    const beforeValue = { permissions: effectivePermissions(target) };
    target.permissions = [...new Set(req.body.permissions)];
    await target.save();
    await recordAudit({ actor: req.user, action: "user.permissions.updated", targetEntity: "User", targetId: target._id, beforeValue, afterValue: { permissions: target.permissions } });
    emitPortalEvent("user:updated", { userId: String(target._id), role: target.role });
    return res.json({ message: "Access permissions updated", user: { id: target._id, name: target.name, email: target.email, role: target.role, permissions: target.permissions } });
  } catch (error) {
    return res.status(400).json({ message: "Could not update user permissions", error: error.message });
  }
};
