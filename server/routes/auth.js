import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Router } from "express";
import { z } from "zod";
import { allUsers, db, findUserByEmail, id, userPublic } from "../db.js";
import { requireAuth, requireAdmin } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

const signupSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters"),
  email: z.string().trim().email("Enter a valid email").toLowerCase(),
  password: z.string().min(6, "Password must be at least 6 characters")
});

const loginSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  password: z.string().min(1, "Password is required")
});

const roleSchema = z.object({
  role: z.enum(["ADMIN", "MEMBER"])
});

function signToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: "7d"
  });
}

router.post("/signup", validate(signupSchema), async (req, res) => {
  const { name, email, password } = req.body;

  if (findUserByEmail(email)) {
    return res.status(409).json({ message: "Email is already registered" });
  }

  const role = db.prepare("SELECT COUNT(*) as count FROM users").get().count === 0 ? "ADMIN" : "MEMBER";
  const userId = id();
  const passwordHash = await bcrypt.hash(password, 10);

  db.prepare(
    `INSERT INTO users (id, name, email, passwordHash, role)
     VALUES (?, ?, ?, ?, ?)`
  ).run(userId, name, email, passwordHash, role);

  const user = userPublic(findUserByEmail(email));
  res.status(201).json({ user, token: signToken(user) });
});

router.post("/login", validate(loginSchema), async (req, res) => {
  const user = findUserByEmail(req.body.email);

  if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
    return res.status(401).json({ message: "Invalid email or password" });
  }

  const responseUser = userPublic(user);
  res.json({ user: responseUser, token: signToken(responseUser) });
});

router.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.user });
});

router.get("/users", requireAuth, (_req, res) => {
  res.json({ users: allUsers() });
});

router.patch("/users/:id/role", requireAuth, requireAdmin, validate(roleSchema), (req, res) => {
  const current = db.prepare("SELECT id, role FROM users WHERE id = ?").get(req.params.id);

  if (!current) {
    return res.status(404).json({ message: "User not found" });
  }

  const adminCount = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'ADMIN'").get().count;

  if (current.id === req.user.id && current.role === "ADMIN" && req.body.role === "MEMBER" && adminCount === 1) {
    return res.status(400).json({ message: "At least one admin is required" });
  }

  db.prepare("UPDATE users SET role = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?").run(req.body.role, req.params.id);
  const user = db.prepare("SELECT id, name, email, role, createdAt FROM users WHERE id = ?").get(req.params.id);
  res.json({ user });
});

export default router;
