import bcrypt from "bcryptjs";
import { db, id, initDb } from "./db.js";

initDb();

const adminId = id();
const memberId = id();
const projectId = id();

db.prepare(
  `INSERT OR IGNORE INTO users (id, name, email, passwordHash, role)
   VALUES (?, ?, ?, ?, ?)`
).run(adminId, "Kshitij Pun", "admin@example.com", await bcrypt.hash("admin123", 10), "ADMIN");

db.prepare(
  `INSERT OR IGNORE INTO users (id, name, email, passwordHash, role)
   VALUES (?, ?, ?, ?, ?)`
).run(memberId, "Piyush Verma", "member@example.com", await bcrypt.hash("member123", 10), "MEMBER");

const admin = db.prepare("SELECT id FROM users WHERE email = ?").get("admin@example.com");
const member = db.prepare("SELECT id FROM users WHERE email = ?").get("member@example.com");

db.prepare(
  `INSERT OR IGNORE INTO projects (id, name, description)
   VALUES (?, ?, ?)`
).run(projectId, "Website Launch", "Coordinate launch tasks across product, design, and engineering.");

const project = db.prepare("SELECT id FROM projects WHERE name = ?").get("Website Launch");

for (const user of [admin, member]) {
  db.prepare("INSERT OR IGNORE INTO project_members (id, projectId, userId) VALUES (?, ?, ?)").run(id(), project.id, user.id);
}

console.log("Seeded demo users without default tasks: admin@example.com/admin123 and member@example.com/member123");
