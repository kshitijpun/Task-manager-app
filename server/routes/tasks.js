import { Router } from "express";
import { z } from "zod";
import { db, hydrateTask, id } from "../db.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";

const router = Router();

const taskSchema = z.object({
  title: z.string().trim().min(2, "Task title must be at least 2 characters"),
  description: z.string().trim().max(1000).optional().or(z.literal("")),
  status: z.enum(["TODO", "IN_PROGRESS", "REVIEW", "DONE"]).default("TODO"),
  priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
  dueDate: z.string().optional().nullable(),
  projectId: z.string().min(1, "Project is required"),
  assigneeId: z.string().optional().nullable()
});

const statusSchema = z.object({
  status: z.enum(["TODO", "IN_PROGRESS", "REVIEW", "DONE"])
});

function canAccessProject(user, projectId) {
  if (user.role === "ADMIN") return true;
  return Boolean(db.prepare("SELECT id FROM project_members WHERE projectId = ? AND userId = ?").get(projectId, user.id));
}

function assigneeIsMember(projectId, assigneeId) {
  if (!assigneeId) return true;
  return Boolean(db.prepare("SELECT id FROM project_members WHERE projectId = ? AND userId = ?").get(projectId, assigneeId));
}

function visibleTasks(user) {
  const rows =
    user.role === "ADMIN"
      ? db.prepare("SELECT * FROM tasks ORDER BY dueDate ASC, createdAt DESC").all()
      : db
          .prepare(
            `SELECT DISTINCT t.*
             FROM tasks t
             LEFT JOIN project_members pm ON pm.projectId = t.projectId
             WHERE t.assigneeId = ? OR pm.userId = ?
             ORDER BY t.dueDate ASC, t.createdAt DESC`
          )
          .all(user.id, user.id);

  return rows.map(hydrateTask);
}

router.get("/", requireAuth, (req, res) => {
  res.json({ tasks: visibleTasks(req.user) });
});

router.post("/", requireAuth, requireAdmin, validate(taskSchema), (req, res) => {
  const project = db.prepare("SELECT id FROM projects WHERE id = ?").get(req.body.projectId);

  if (!project) {
    return res.status(404).json({ message: "Project not found" });
  }

  if (!assigneeIsMember(req.body.projectId, req.body.assigneeId)) {
    return res.status(400).json({ message: "Assignee must be a project member" });
  }

  const taskId = id();
  db.prepare(
    `INSERT INTO tasks (id, title, description, status, priority, dueDate, projectId, assigneeId, reporterId)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    taskId,
    req.body.title,
    req.body.description || null,
    req.body.status,
    req.body.priority,
    req.body.dueDate ? new Date(req.body.dueDate).toISOString() : null,
    req.body.projectId,
    req.body.assigneeId || null,
    req.user.id
  );

  res.status(201).json({ task: hydrateTask(db.prepare("SELECT * FROM tasks WHERE id = ?").get(taskId)) });
});

router.patch("/:id", requireAuth, validate(taskSchema.partial().merge(z.object({ projectId: z.string().optional() }))), (req, res) => {
  const existing = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);

  if (!existing) {
    return res.status(404).json({ message: "Task not found" });
  }

  if (req.user.role !== "ADMIN") {
    if (Object.keys(req.body).some((key) => key !== "status")) {
      return res.status(403).json({ message: "Members can only update task status" });
    }

    if (!canAccessProject(req.user, existing.projectId)) {
      return res.status(403).json({ message: "You do not have access to this task" });
    }
  }

  const nextProjectId = req.body.projectId || existing.projectId;

  if (!assigneeIsMember(nextProjectId, req.body.assigneeId)) {
    return res.status(400).json({ message: "Assignee must be a project member" });
  }

  const next = {
    title: req.body.title ?? existing.title,
    description: req.body.description === "" ? null : req.body.description ?? existing.description,
    status: req.body.status ?? existing.status,
    priority: req.body.priority ?? existing.priority,
    dueDate: req.body.dueDate ? new Date(req.body.dueDate).toISOString() : req.body.dueDate === "" ? null : existing.dueDate,
    projectId: nextProjectId,
    assigneeId: req.body.assigneeId === "" ? null : req.body.assigneeId ?? existing.assigneeId
  };

  db.prepare(
    `UPDATE tasks
     SET title = ?, description = ?, status = ?, priority = ?, dueDate = ?, projectId = ?, assigneeId = ?, updatedAt = CURRENT_TIMESTAMP
     WHERE id = ?`
  ).run(next.title, next.description, next.status, next.priority, next.dueDate, next.projectId, next.assigneeId, req.params.id);

  res.json({ task: hydrateTask(db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id)) });
});

router.patch("/:id/status", requireAuth, validate(statusSchema), (req, res) => {
  const existing = db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id);

  if (!existing) {
    return res.status(404).json({ message: "Task not found" });
  }

  if (!canAccessProject(req.user, existing.projectId)) {
    return res.status(403).json({ message: "You do not have access to this task" });
  }

  db.prepare("UPDATE tasks SET status = ?, updatedAt = CURRENT_TIMESTAMP WHERE id = ?").run(req.body.status, req.params.id);
  res.json({ task: hydrateTask(db.prepare("SELECT * FROM tasks WHERE id = ?").get(req.params.id)) });
});

router.delete("/:id", requireAuth, requireAdmin, (req, res) => {
  db.prepare("DELETE FROM tasks WHERE id = ?").run(req.params.id);
  res.status(204).end();
});

export default router;
