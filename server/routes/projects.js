import { Router } from "express";
import { z } from "zod";
import { db, hydrateProject, id } from "../db.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

const projectSchema = z.object({
  name: z.string().trim().min(2, "Project name must be at least 2 characters"),
  description: z.string().trim().max(500).optional().or(z.literal(""))
});

const memberSchema = z.object({
  email: z.string().trim().email().toLowerCase()
});

function visibleProjects(user) {
  const rows =
    user.role === "ADMIN"
      ? db.prepare("SELECT * FROM projects ORDER BY updatedAt DESC").all()
      : db
          .prepare(
            `SELECT p.*
             FROM projects p
             JOIN project_members pm ON pm.projectId = p.id
             WHERE pm.userId = ?
             ORDER BY p.updatedAt DESC`
          )
          .all(user.id);

  return rows.map(hydrateProject);
}

router.get("/", requireAuth, (req, res) => {
  res.json({ projects: visibleProjects(req.user) });
});

router.post("/", requireAuth, requireAdmin, validate(projectSchema), (req, res) => {
  const projectId = id();

  db.prepare("INSERT INTO projects (id, name, description) VALUES (?, ?, ?)").run(
    projectId,
    req.body.name,
    req.body.description || null
  );
  db.prepare("INSERT INTO project_members (id, projectId, userId) VALUES (?, ?, ?)").run(id(), projectId, req.user.id);

  res.status(201).json({ project: hydrateProject(db.prepare("SELECT * FROM projects WHERE id = ?").get(projectId)) });
});

router.patch("/:id", requireAuth, requireAdmin, validate(projectSchema), (req, res) => {
  db.prepare("UPDATE projects SET name = ?, description = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?").run(
    req.body.name,
    req.body.description || null,
    req.params.id
  );

  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(req.params.id);
  if (!project) return res.status(404).json({ message: "Project not found" });

  res.json({ project: hydrateProject(project) });
});

router.delete("/:id", requireAuth, requireAdmin, (req, res) => {
  db.prepare("DELETE FROM projects WHERE id = ?").run(req.params.id);
  res.status(204).end();
});

router.post("/:id/members", requireAuth, requireAdmin, validate(memberSchema), (req, res) => {
  const user = db.prepare("SELECT id FROM users WHERE email = ?").get(req.body.email);

  if (!user) {
    return res.status(404).json({ message: "No user found with that email" });
  }

  db.prepare("INSERT OR IGNORE INTO project_members (id, projectId, userId) VALUES (?, ?, ?)").run(
    id(),
    req.params.id,
    user.id
  );

  const project = db.prepare("SELECT * FROM projects WHERE id = ?").get(req.params.id);
  res.json({ project: hydrateProject(project) });
});

router.delete("/:id/members/:userId", requireAuth, requireAdmin, (req, res) => {
  db.prepare("DELETE FROM project_members WHERE projectId = ? AND userId = ?").run(req.params.id, req.params.userId);
  res.status(204).end();
});

export default router;
