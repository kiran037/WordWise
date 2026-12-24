import { Router } from "express";
import { sendOk } from "../lib/errors.js";
import { requireAuth } from "../middleware/auth.js";

export const authRouter = Router();

/**
 * GET /api/v1/auth/me
 * Returns authoritative server-verified session identity, roles, and permissions.
 */
authRouter.get("/me", requireAuth, (req, res) => {
  const auth = req.auth!;
  return sendOk(res, {
    userId: auth.userId,
    email: auth.email,
    fullName: auth.fullName,
    accountStatus: auth.accountStatus,
    roles: auth.roles,
    permissions: auth.permissions
  });
});
