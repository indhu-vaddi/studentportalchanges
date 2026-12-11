import User, { ROLES } from "../models/User.js";

async function ensureSuperAdmin({ name, email, password }) {
  if (!email) return;
  const normalizedEmail = email.toLowerCase().trim();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    if (existing.role !== ROLES.SUPERADMIN) {
      throw new Error(`${normalizedEmail} already belongs to a ${existing.role} account; refusing to promote it automatically`);
    }
    return;
  }
  if (!password) {
    console.warn(`Skipping Super Admin seed for ${normalizedEmail}: set its password in the project .env.local`);
    return;
  }
  await User.create({ name, email: normalizedEmail, password, role: ROLES.SUPERADMIN, isActive: true, emailVerified: true });
  console.log(`Super Admin created: ${normalizedEmail}`);
}

export default async function seedConfiguredSuperAdmins() {
  await ensureSuperAdmin({
    name: process.env.SEED_SUPERADMIN_NAME || "Super Admin",
    email: process.env.SEED_SUPERADMIN_EMAIL,
    password: process.env.SEED_SUPERADMIN_PASSWORD,
  });
  await ensureSuperAdmin({
    name: process.env.SEED_SECOND_SUPERADMIN_NAME || "Naveen Kumar",
    email: process.env.SEED_SECOND_SUPERADMIN_EMAIL || "naveen@gmail.com",
    password: process.env.SEED_SECOND_SUPERADMIN_PASSWORD,
  });
}
