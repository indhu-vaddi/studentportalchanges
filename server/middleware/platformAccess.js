import PlatformSettings from "../models/PlatformSettings.js";
import { ROLES } from "../models/User.js";

export function platformAccess(feature) {
  return async (req, res, next) => {
    try {
      const settings = await PlatformSettings.findOne({ key: "platform" }).lean();
      if (settings?.maintenanceMode && req.user?.role !== ROLES.SUPERADMIN) {
        return res.status(503).json({ message: "The portal is in maintenance mode. Please try again later." });
      }
      if (feature && settings?.featureFlags?.[feature] === false) {
        return res.status(503).json({ message: `The ${feature} module is temporarily disabled.` });
      }
      return next();
    } catch (error) {
      return res.status(500).json({ message: "Could not verify portal availability", error: error.message });
    }
  };
}
