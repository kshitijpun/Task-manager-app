import { useEffect, useMemo, useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import {
  BarChart3,
  CheckCircle2,
  Circle,
  Clock3,
  ClipboardCheck,
  FolderKanban,
  LoaderCircle,
  LogOut,
  Plus,
  Shield,
  Users
} from "lucide-react";
import { format, isPast } from "date-fns";
import { api } from "./lib/api";
import { useAuth } from "./lib/auth";
import { clsx } from "clsx";

const statuses = ["TODO", "IN_PROGRESS", "REVIEW", "DONE"];
const priorities = ["LOW", "MEDIUM", "HIGH", "URGENT"];

function Shell() {
  const { user, logout } = useAuth();
  const [data, setData] = useState({ dashboard: null, projects: [], tasks: [], users: [] });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  async function load() {
    setBusy(true);
    setError("");
    try {
      const [dashboard, projects, tasks, users] = await Promise.all([
        api("/dashboard"),
        api("/projects"),
        api("/tasks"),
        api("/auth/users")
      ]);
      setData({ dashboard, projects: projects.projects, tasks: tasks.tasks, users: users.users });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <FolderKanban size={26} />
          <div>
            <strong>TeamHUDDLE</strong>
            <span>Team manager</span>
          </div>
        </div>
        <nav>
          <a href="#dashboard"><BarChart3 size={18} /> Dashboard</a>
          <a href="#projects"><Users size={18} /> Projects</a>
          <a href="#tasks"><CheckCircle2 size={18} /> Tasks</a>
          {user.role === "ADMIN" && <a href="#users"><Shield size={18} /> Users</a>}
        </nav>
        <div className="profile">
          <div className="avatar">{user.name.slice(0, 1).toUpperCase()}</div>
          <div>
            <strong>{user.name}</strong>
            <span>{user.role.toLowerCase()}</span>
          </div>
          <button className="icon-btn" onClick={logout} title="Log out">
            <LogOut size={18} />
          </button>
        </div>
      </aside>

      <main>
        <header className="topbar">
          <div>
            <p className="eyebrow">Workspace</p>
            <h1>Team Task Manager</h1>
          </div>
          <button className="primary" onClick={load}>Refresh</button>
        </header>

        {error && <div className="alert">{error}</div>}
        {busy && <div className="loading">Loading workspace...</div>}
        {!busy && (
          <>
            <Dashboard dashboard={data.dashboard} />
            <Projects projects={data.projects} users={data.users} onChange={load} isAdmin={user.role === "ADMIN"} />
            <Tasks tasks={data.tasks} projects={data.projects} users={data.users} onChange={load} isAdmin={user.role === "ADMIN"} />
            {user.role === "ADMIN" && <UsersPanel users={data.users} currentUser={user} onChange={load} />}
          </>
        )}
      </main>
    </div>
  );
}

function Dashboard({ dashboard }) {
  const cards = [
    ["Total tasks", dashboard.summary.totalTasks, CheckCircle2],
    ["Projects", dashboard.summary.totalProjects, FolderKanban],
    ["Assigned to me", dashboard.summary.assignedToMe, Users],
    ["Overdue", dashboard.summary.overdue, Clock3]
  ];
  const statusCards = [
    ["TODO", Circle],
    ["IN_PROGRESS", LoaderCircle],
    ["REVIEW", ClipboardCheck],
    ["DONE", CheckCircle2]
  ];

  return (
    <section id="dashboard" className="section">
      <div className="section-title">
        <h2>Dashboard</h2>
        <span>{dashboard.summary.completion}% completion</span>
      </div>
      <div className="stats-grid">
        {cards.map(([label, value, Icon]) => (
          <article className="stat-card" key={label}>
            <Icon size={21} />
            <span>{label}</span>
            <strong>{value}</strong>
          </article>
        ))}
      </div>
      <div className="dashboard-grid">
        <div className="panel">
          <h3>Status overview</h3>
          <div className="status-icons">
            {statusCards.map(([status, Icon]) => (
              <div className={`status-icon ${status.toLowerCase()}`} key={status}>
                <span><Icon size={22} /></span>
                <strong>{dashboard.byStatus[status]}</strong>
                <small>{label(status)}</small>
              </div>
            ))}
          </div>
        </div>
        <div className="panel">
          <h3>Project progress</h3>
          <div className="progress-list">
            {dashboard.projectProgress.map((project) => (
              <div key={project.id}>
                <span>{project.name}</span>
                <strong>{project.progress}%</strong>
                <div className="bar"><i style={{ width: `${project.progress}%` }} /></div>
              </div>
            ))}
            {!dashboard.projectProgress.length && <p className="muted">No projects yet.</p>}
          </div>
        </div>
      </div>
    </section>
  );
}

function Projects({ projects, users, onChange, isAdmin }) {
  const [form, setForm] = useState({ name: "", description: "" });
  const [memberEmail, setMemberEmail] = useState({});
  const [error, setError] = useState("");

  async function createProject(event) {
    event.preventDefault();
    setError("");
    try {
      await api("/projects", { method: "POST", body: JSON.stringify(form) });
      setForm({ name: "", description: "" });
      onChange();
    } catch (err) {
      setError(err.message);
    }
  }

  async function addMember(projectId) {
    setError("");
    try {
      await api(`/projects/${projectId}/members`, {
        method: "POST",
        body: JSON.stringify({ email: memberEmail[projectId] || "" })
      });
      setMemberEmail((next) => ({ ...next, [projectId]: "" }));
      onChange();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section id="projects" className="section">
      <div className="section-title">
        <h2>Projects</h2>
        <span>{projects.length} active</span>
      </div>
      {error && <div className="alert">{error}</div>}
      {isAdmin && (
        <form className="inline-form" onSubmit={createProject}>
          <input placeholder="Project name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          <input placeholder="Description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          <button className="primary"><Plus size={16} /> Project</button>
        </form>
      )}
      <div className="project-grid">
        {projects.map((project) => (
          <article className="card" key={project.id}>
            <div className="card-head">
              <div>
                <h3>{project.name}</h3>
                <p>{project.description || "No description"}</p>
              </div>
              <span>{project.tasks.length} tasks</span>
            </div>
            <div className="chips">
              {project.members.map(({ user }) => (
                <span className="chip" key={user.id}>{user.name}</span>
              ))}
            </div>
            {isAdmin && (
              <div className="member-row">
                <select value={memberEmail[project.id] || ""} onChange={(event) => setMemberEmail({ ...memberEmail, [project.id]: event.target.value })}>
                  <option value="">Add member by email</option>
                  {users.map((user) => <option key={user.id} value={user.email}>{user.name} - {user.email}</option>)}
                </select>
                <button onClick={() => addMember(project.id)}>Add</button>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}

function Tasks({ tasks, projects, onChange, isAdmin }) {
  const [draggedTaskId, setDraggedTaskId] = useState("");
  const [dropStatus, setDropStatus] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    projectId: "",
    assigneeId: "",
    priority: "MEDIUM",
    status: "TODO",
    dueDate: ""
  });
  const [error, setError] = useState("");

  const projectMembers = useMemo(() => {
    return projects.find((project) => project.id === form.projectId)?.members.map((member) => member.user) || [];
  }, [projects, form.projectId]);

  async function createTask(event) {
    event.preventDefault();
    setError("");
    try {
      await api("/tasks", { method: "POST", body: JSON.stringify(form) });
      setForm({ title: "", description: "", projectId: "", assigneeId: "", priority: "MEDIUM", status: "TODO", dueDate: "" });
      onChange();
    } catch (err) {
      setError(err.message);
    }
  }

  async function updateStatus(task, status) {
    if (task.status === status) return;
    await api(`/tasks/${task.id}/status`, { method: "PATCH", body: JSON.stringify({ status }) });
    onChange();
  }

  async function dropTask(event, status) {
    event.preventDefault();
    const taskId = event.dataTransfer.getData("text/task-id") || draggedTaskId;
    const task = tasks.find((item) => item.id === taskId);
    setDraggedTaskId("");
    setDropStatus("");

    if (!task || task.status === status) return;

    try {
      await updateStatus(task, status);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section id="tasks" className="section">
      <div className="section-title">
        <h2>Kanban Board</h2>
        <span>{tasks.length} visible tasks</span>
      </div>
      {error && <div className="alert">{error}</div>}
      {isAdmin && (
        <form className="task-form" onSubmit={createTask}>
          <input placeholder="Task title" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
          <input placeholder="Description" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} />
          <select value={form.projectId} onChange={(event) => setForm({ ...form, projectId: event.target.value, assigneeId: "" })}>
            <option value="">Project</option>
            {projects.map((project) => <option key={project.id} value={project.id}>{project.name}</option>)}
          </select>
          <select value={form.assigneeId} onChange={(event) => setForm({ ...form, assigneeId: event.target.value })}>
            <option value="">Unassigned</option>
            {projectMembers.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
          </select>
          <select value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value })}>
            {priorities.map((priority) => <option key={priority}>{priority}</option>)}
          </select>
          <input type="date" value={form.dueDate} onChange={(event) => setForm({ ...form, dueDate: event.target.value })} />
          <button className="primary"><Plus size={16} /> Task</button>
        </form>
      )}
      <div className="task-board">
        {statuses.map((status) => (
          <div
            className={clsx("column", dropStatus === status && "drop-ready")}
            key={status}
            onDragOver={(event) => {
              event.preventDefault();
              setDropStatus(status);
            }}
            onDragLeave={() => setDropStatus("")}
            onDrop={(event) => dropTask(event, status)}
          >
            <div className="column-head">
              <h3>{label(status)}</h3>
              <span>{tasks.filter((task) => task.status === status).length}</span>
            </div>
            <div className="drop-zone">
              {tasks.filter((task) => task.status === status).map((task) => (
              <article
                className={clsx("task-card", draggedTaskId === task.id && "dragging")}
                draggable
                key={task.id}
                onDragStart={(event) => {
                  event.dataTransfer.effectAllowed = "move";
                  event.dataTransfer.setData("text/task-id", task.id);
                  setDraggedTaskId(task.id);
                }}
                onDragEnd={() => {
                  setDraggedTaskId("");
                  setDropStatus("");
                }}
              >
                <div className="task-top">
                  <strong>{task.title}</strong>
                  <span className={clsx("priority", task.priority.toLowerCase())}>{task.priority}</span>
                </div>
                <p>{task.description || "No description"}</p>
                <div className="meta">
                  <span>{task.project.name}</span>
                  <span>{task.assignee?.name || "Unassigned"}</span>
                </div>
                {task.dueDate && (
                  <div className={clsx("due", isPast(new Date(task.dueDate)) && task.status !== "DONE" && "late")}>
                    Due {format(new Date(task.dueDate), "MMM d")}
                  </div>
                )}
                <select value={task.status} onChange={(event) => updateStatus(task, event.target.value)}>
                  {statuses.map((nextStatus) => <option key={nextStatus}>{nextStatus}</option>)}
                </select>
              </article>
            ))}
              {!tasks.some((task) => task.status === status) && <div className="empty-drop">Drop tasks here</div>}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function UsersPanel({ users, currentUser, onChange }) {
  async function updateRole(user, role) {
    await api(`/auth/users/${user.id}/role`, { method: "PATCH", body: JSON.stringify({ role }) });
    onChange();
  }

  return (
    <section id="users" className="section">
      <div className="section-title">
        <h2>Users</h2>
        <span>Role based access</span>
      </div>
      <div className="panel table-panel">
        {users.map((user) => (
          <div className="user-row" key={user.id}>
            <div>
              <strong>{user.name}</strong>
              <span>{user.email}</span>
            </div>
            <select disabled={user.id === currentUser.id} value={user.role} onChange={(event) => updateRole(user, event.target.value)}>
              <option>ADMIN</option>
              <option>MEMBER</option>
            </select>
          </div>
        ))}
      </div>
    </section>
  );
}

function AuthPage({ mode }) {
  const { login, signup } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const isSignup = mode === "signup";

  async function submit(event) {
    event.preventDefault();
    setError("");
    try {
      if (isSignup) await signup(form);
      else await login({ email: form.email, password: form.password });
      navigate("/");
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="auth-layout">
      <div className="auth-visual">
        <FolderKanban size={40} />
        <h1>TeamHUDDLE</h1>
        <p>Move every task from first spark to final check.</p>
      </div>
      <form className="auth-card" onSubmit={submit}>
        <h2>{isSignup ? "Create account" : "Welcome back"}</h2>
        {error && <div className="alert">{error}</div>}
        {isSignup && <input placeholder="Name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />}
        <input placeholder="Email" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
        <input placeholder="Password" type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
        <button className="primary">{isSignup ? "Sign up" : "Log in"}</button>
        <button type="button" className="link-button" onClick={() => navigate(isSignup ? "/login" : "/signup")}>
          {isSignup ? "Already have an account? Log in" : "Need an account? Sign up"}
        </button>
      </form>
    </div>
  );
}

function Protected() {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">Checking session...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return <Shell />;
}

function App() {
  const { user, loading } = useAuth();

  if (loading) return <div className="loading">Loading...</div>;

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <AuthPage mode="login" />} />
      <Route path="/signup" element={user ? <Navigate to="/" replace /> : <AuthPage mode="signup" />} />
      <Route path="/*" element={<Protected />} />
    </Routes>
  );
}

function label(value) {
  return value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (char) => char.toUpperCase());
}

export default App;
