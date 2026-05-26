import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { DatabaseSync } from "node:sqlite";

const __filename = fileURLToPath(import.meta.url);
const rootDir = path.resolve(path.dirname(__filename), "..");

function databasePath() {
  const url = process.env.DATABASE_URL || "file:./prisma/dev.db";

  if (!url.startsWith("file:")) {
    throw new Error("This app expects DATABASE_URL to use file: SQLite syntax");
  }

  return path.resolve(rootDir, url.replace("file:", ""));
}

const dbFile = databasePath();
fs.mkdirSync(path.dirname(dbFile), { recursive: true });

export const db = new DatabaseSync(dbFile);
db.exec("PRAGMA foreign_keys = ON");

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      passwordHash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'MEMBER',
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS project_members (
      id TEXT PRIMARY KEY,
      projectId TEXT NOT NULL,
      userId TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(projectId, userId),
      FOREIGN KEY(projectId) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY(userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS tasks (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      description TEXT,
      status TEXT NOT NULL DEFAULT 'TODO',
      priority TEXT NOT NULL DEFAULT 'MEDIUM',
      dueDate TEXT,
      projectId TEXT NOT NULL,
      assigneeId TEXT,
      reporterId TEXT NOT NULL,
      createdAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY(projectId) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY(assigneeId) REFERENCES users(id) ON DELETE SET NULL,
      FOREIGN KEY(reporterId) REFERENCES users(id) ON DELETE CASCADE
    );
  `);
}

export function id() {
  return randomUUID();
}

export function userPublic(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt
  };
}

export function allUsers() {
  return db.prepare("SELECT id, name, email, role, createdAt FROM users ORDER BY createdAt ASC").all();
}

export function findUserByEmail(email) {
  return db.prepare("SELECT * FROM users WHERE email = ?").get(email);
}

export function findUserById(userId) {
  return db.prepare("SELECT id, name, email, role, createdAt FROM users WHERE id = ?").get(userId);
}

export function projectMembers(projectId) {
  return db
    .prepare(
      `SELECT u.id, u.name, u.email, u.role
       FROM project_members pm
       JOIN users u ON u.id = pm.userId
       WHERE pm.projectId = ?
       ORDER BY u.name`
    )
    .all(projectId)
    .map((user) => ({ user }));
}

export function projectTasks(projectId) {
  return db.prepare("SELECT * FROM tasks WHERE projectId = ? ORDER BY createdAt DESC").all(projectId);
}

export function hydrateProject(project) {
  return {
    ...project,
    members: projectMembers(project.id),
    tasks: projectTasks(project.id)
  };
}

export function hydrateTask(task) {
  return {
    ...task,
    project: db.prepare("SELECT id, name FROM projects WHERE id = ?").get(task.projectId),
    assignee: task.assigneeId ? findUserById(task.assigneeId) : null,
    reporter: findUserById(task.reporterId)
  };
}

initDb();
