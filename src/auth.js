import express from "express";
import fs from "node:fs/promises";
import path from "node:path";
import jwt from "jsonwebtoken";

const router = express.Router();

const ADMINS_PATH = path.resolve(process.cwd(), "data/admins.json");

const JWT_SECRET = process.env.JWT_SECRET || "dev_secret_change_me";
const JWT_EXPIRES_IN = "7d";

const safeAdmin = (a) => ({ id: a.id, name: a.name, email: a.email });

const normalizeEmail = (v) =>
  String(v ?? "")
    .trim()
    .toLowerCase();

const signToken = (admin) =>
  jwt.sign(
    { sub: admin.id, email: admin.email, name: admin.name },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN },
  );

let ADMIN_CACHE = null;

async function loadAdmins() {
  if (Array.isArray(ADMIN_CACHE)) return ADMIN_CACHE;

  const raw = await fs.readFile(ADMINS_PATH, "utf8");
  const parsed = JSON.parse(raw);

  const admins = Array.isArray(parsed) ? parsed : parsed?.admins;

  if (!Array.isArray(admins)) {
    throw new Error(
      "admins.json must be an array, or an object like { admins: [] }",
    );
  }

  ADMIN_CACHE = admins;
  return ADMIN_CACHE;
}

async function reloadAdmins() {
  ADMIN_CACHE = null;
  return loadAdmins();
}

export const requireAuth = (req, res, next) => {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;

  if (!token) return res.status(401).json({ error: "Missing Bearer token" });

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.auth = payload;
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
};

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    const e = normalizeEmail(email);
    const p = String(password ?? "");

    if (!e || !p) {
      return res.status(400).json({ error: "email and password are required" });
    }

    const admins = await loadAdmins();

    const admin = admins.find((a) => normalizeEmail(a.email) === e);

    if (!admin || admin.password !== p) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = signToken(admin);

    return res.json({
      admin: safeAdmin(admin),
      token,
    });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Auth server error" });
  }
});

router.get("/me", requireAuth, async (req, res) => {
  try {
    const admins = await loadAdmins();
    const id = req.auth?.sub;

    const admin = admins.find((a) => a.id === id) ?? null;
    if (!admin) return res.status(401).json({ error: "Not authenticated" });

    return res.json({ admin: safeAdmin(admin) });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: "Auth server error" });
  }
});

router.post("/logout", (_req, res) => {
  return res.json({ ok: true });
});

export default router;
