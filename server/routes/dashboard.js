import { Router } from "express";
import { db, hydrateTask } from "../db.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

function visibleTasks(user) {
  const rows =
    user.role === "ADMIN"
      ? db.prepare("SELECT * FROM tasks").all()
      : db
          .prepare(
            `SELECT DISTINCT t.*
             FROM tasks t
             LEFT JOIN project_members pm ON pm.projectId = t.projectId
             WHERE t.assigneeId = ? OR pm.userId = ?`
          )
          .all(user.id, user.id);

  return rows.map(hydrateTask);
}

function visibleProjects(user) {
  return user.role === "ADMIN"
    ? db.prepare("SELECT * FROM projects").all()
    : db
        .prepare(
          `SELECT p.*
           FROM projects p
           JOIN project_members pm ON pm.projectId = p.id
           WHERE pm.userId = ?`
        )
        .all(user.id);
}

router.get("/", requireAuth, (req, res) => {
  const tasks = visibleTasks(req.user);
  const projects = visibleProjects(req.user);
  const users = db.prepare("SELECT COUNT(*) as count FROM users").get().count;
  const now = new Date();
  const byStatus = { TODO: 0, IN_PROGRESS: 0, REVIEW: 0, DONE: 0 };

  for (const task of tasks) {
    byStatus[task.status] += 1;
  }

  const overdue = tasks.filter((task) => task.dueDate && new Date(task.dueDate) < now && task.status !== "DONE");
  const assignedToMe = tasks.filter((task) => task.assigneeId === req.user.id && task.status !== "DONE");
  const completion = tasks.length ? Math.round((byStatus.DONE / tasks.length) * 100) : 0;

  const projectProgress = projects.map((project) => {
    const projectTasks = db.prepare("SELECT status FROM tasks WHERE projectId = ?").all(project.id);
    const done = projectTasks.filter((task) => task.status === "DONE").length;
    const members = db.prepare("SELECT COUNT(*) as count FROM project_members WHERE projectId = ?").get(project.id).count;

    return {
      id: project.id,
      name: project.name,
      totalTasks: projectTasks.length,
      doneTasks: done,
      members,
      progress: projectTasks.length ? Math.round((done / projectTasks.length) * 100) : 0
    };
  });

  res.json({
    summary: {
      totalTasks: tasks.length,
      totalProjects: projects.length,
      totalUsers: users,
      overdue: overdue.length,
      assignedToMe: assignedToMe.length,
      completion
    },
    byStatus,
    overdue,
    projectProgress
  });
});

export default router;
