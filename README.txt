Team Task Manager - Full Stack Assignment

Live URL:
Add your Railway URL here after deployment.

GitHub Repository:
Add your GitHub repository URL here after pushing.

Overview:
Team Task Manager is a full-stack web app for creating projects, managing team members, assigning tasks, and tracking project progress. It includes authentication, role-based access control, validations, relationships, REST APIs, and a dashboard for task status and overdue work.

Tech Stack:
- Frontend: React, Vite, React Router, Lucide icons
- Backend: Node.js, Express
- Database: SQLite with Node's built-in SQLite driver
- Auth: JWT and bcrypt password hashing
- Deployment: Railway

Roles:
- Admin: create projects, add/remove project members, create/update/delete tasks, assign tasks, view dashboard
- Member: view joined projects, view assigned/team tasks, update task status, view dashboard

Local Setup:
1. Install dependencies:
   npm install

2. Create environment file:
   cp .env.example .env

3. Create database tables:
   npm run db:push

4. Optional demo data:
   npm run db:seed

5. Run locally:
   npm run dev

Local URLs:
- Frontend: http://localhost:5173
- API: http://localhost:8080/api/health

Railway Deployment:
1. Push this project to GitHub.
2. Create a new Railway project from the GitHub repo.
3. Add these environment variables:
   DATABASE_URL=file:./prisma/dev.db
   JWT_SECRET=<your-long-random-secret>
   NODE_ENV=production
4. Railway will run npm install, npm run build, then npm run start.
5. Open the generated Railway domain and test signup/login.

Important API Routes:
- POST /api/auth/signup
- POST /api/auth/login
- GET /api/auth/me
- GET /api/projects
- POST /api/projects
- POST /api/projects/:id/members
- DELETE /api/projects/:id/members/:userId
- GET /api/tasks
- POST /api/tasks
- PATCH /api/tasks/:id
- DELETE /api/tasks/:id
- GET /api/dashboard

Demo Video Script:
1. Show signup and login.
2. Create a project as Admin.
3. Add a member by email.
4. Create tasks with assignee, priority, due date, and status.
5. Log in as Member and update assigned task status.
6. Show dashboard cards, project progress, status counts, and overdue tasks.

Notes:
- The first signed-up user automatically becomes Admin. Later users become Members.
- Admins can promote/demote users from the Users page.
- SQLite is used for a simple Railway-friendly assignment deployment. For production, switch to Railway Postgres.
