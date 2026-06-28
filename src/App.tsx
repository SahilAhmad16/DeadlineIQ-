import { FormEvent, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";

type TaskStatus = "todo" | "in-progress" | "blocked" | "done";
type TaskPriority = "low" | "medium" | "high" | "critical";

type User = {
  id: string;
  name: string;
  email: string;
};

type UploadDocument = {
  id: string;
  projectId: string;
  name: string;
  mimeType: string;
  content: string;
  uploadedAt: string;
};

type Task = {
  id: string;
  projectId: string;
  title: string;
  description: string;
  owner: string;
  dueDate: string;
  priority: TaskPriority;
  status: TaskStatus;
  dependencies: string[];
  sourceDocumentId?: string;
  aiConfidence: number;
};

type Milestone = {
  id: string;
  title: string;
  date: string;
  taskIds: string[];
};

type Risk = {
  id: string;
  level: "low" | "medium" | "high";
  reason: string;
  impactedTaskIds: string[];
};

type NotificationItem = {
  id: string;
  projectId: string;
  message: string;
  targetOwner: string;
  createdAt: string;
  sentAt?: string;
};

type Project = {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  members: string[];
  tasks: Task[];
  milestones: Milestone[];
  risks: Risk[];
  notifications: NotificationItem[];
  healthScore: number;
};

type LemmaState = {
  users: User[];
  sessionUserId?: string;
  projects: Project[];
  documents: UploadDocument[];
};

const LEMMA_STORAGE_KEY = "ai-deadline-rescue-lemma-v1";

const statusColumns: { id: TaskStatus; label: string }[] = [
  { id: "todo", label: "To Do" },
  { id: "in-progress", label: "In Progress" },
  { id: "blocked", label: "Blocked" },
  { id: "done", label: "Done" },
];

const seedData = (): LemmaState => {
  const projectId = uid();
  const kickoffDocId = uid();
  const sprintDocId = uid();
  const now = new Date();
  const plusDays = (d: number) => new Date(now.getTime() + d * 86400000).toISOString();

  const tasks: Task[] = [
    {
      id: uid(),
      projectId,
      title: "Finalize investor update narrative",
      description: "Compile roadmap wins and include retention metrics.",
      owner: "Nina",
      dueDate: plusDays(2),
      priority: "high",
      status: "in-progress",
      dependencies: [],
      sourceDocumentId: kickoffDocId,
      aiConfidence: 0.91,
    },
    {
      id: uid(),
      projectId,
      title: "Ship onboarding email automation",
      description: "Connect trigger with user activation event and QA it.",
      owner: "Arjun",
      dueDate: plusDays(4),
      priority: "critical",
      status: "blocked",
      dependencies: [],
      sourceDocumentId: sprintDocId,
      aiConfidence: 0.88,
    },
    {
      id: uid(),
      projectId,
      title: "Create paid campaign creatives",
      description: "Design static + short video assets for launch week.",
      owner: "Maya",
      dueDate: plusDays(6),
      priority: "medium",
      status: "todo",
      dependencies: [],
      sourceDocumentId: sprintDocId,
      aiConfidence: 0.84,
    },
    {
      id: uid(),
      projectId,
      title: "Publish technical release notes",
      description: "Summarize API changes and migration path.",
      owner: "Leo",
      dueDate: plusDays(-1),
      priority: "high",
      status: "todo",
      dependencies: [],
      sourceDocumentId: kickoffDocId,
      aiConfidence: 0.86,
    },
  ];

  tasks[2].dependencies = [tasks[1].id];

  const milestones: Milestone[] = [
    { id: uid(), title: "Risk Stabilization", date: plusDays(3), taskIds: [tasks[1].id, tasks[3].id] },
    { id: uid(), title: "Launch Readiness", date: plusDays(7), taskIds: [tasks[0].id, tasks[2].id] },
  ];

  const risks: Risk[] = [
    {
      id: uid(),
      level: "high",
      reason: "Blocked automation task may delay launch sequence.",
      impactedTaskIds: [tasks[1].id],
    },
  ];

  const project: Project = {
    id: projectId,
    name: "Series A Launch Sprint",
    description: "Cross-functional push to ship acquisition and onboarding improvements.",
    createdAt: now.toISOString(),
    members: ["Nina", "Arjun", "Maya", "Leo"],
    tasks,
    milestones,
    risks,
    notifications: [
      {
        id: uid(),
        projectId,
        message: "Arjun, what blocker is preventing onboarding automation from shipping today?",
        targetOwner: "Arjun",
        createdAt: now.toISOString(),
      },
    ],
    healthScore: calculateHealthScore(tasks, risks),
  };

  return {
    users: [{ id: uid(), name: "Demo Lead", email: "demo@deadline-rescue.ai" }],
    sessionUserId: undefined,
    projects: [project],
    documents: [
      {
        id: kickoffDocId,
        projectId,
        name: "Kickoff Notes.txt",
        mimeType: "text/plain",
        content:
          "Action: Publish technical release notes by Friday. Owner: Leo. Risk: migration confusion if docs are late.",
        uploadedAt: now.toISOString(),
      },
      {
        id: sprintDocId,
        projectId,
        name: "Sprint Planning.txt",
        mimeType: "text/plain",
        content:
          "Task: Ship onboarding email automation ASAP. Owner: Arjun. Depends on legal review. Deadline: next week.",
        uploadedAt: now.toISOString(),
      },
    ],
  };
};

class LemmaSDK {
  private load(): LemmaState {
    if (typeof window === "undefined") return seedData();
    const raw = localStorage.getItem(LEMMA_STORAGE_KEY);
    if (!raw) {
      const initial = seedData();
      this.save(initial);
      return initial;
    }
    try {
      return JSON.parse(raw) as LemmaState;
    } catch {
      const initial = seedData();
      this.save(initial);
      return initial;
    }
  }

  private save(state: LemmaState) {
    if (typeof window !== "undefined") {
      localStorage.setItem(LEMMA_STORAGE_KEY, JSON.stringify(state));
    }
  }

  auth = {
    signIn: (name: string, email: string) => {
      const state = this.load();
      const existing = state.users.find((user) => user.email.toLowerCase() === email.toLowerCase());
      const user = existing ?? { id: uid(), name: name.trim() || "Teammate", email };
      const next: LemmaState = {
        ...state,
        users: existing ? state.users : [...state.users, user],
        sessionUserId: user.id,
      };
      this.save(next);
      return user;
    },
    signOut: () => {
      const state = this.load();
      this.save({ ...state, sessionUserId: undefined });
    },
    currentUser: () => {
      const state = this.load();
      return state.users.find((user) => user.id === state.sessionUserId) ?? null;
    },
  };

  datastore = {
    getProjects: () => this.load().projects,
    saveProject: (project: Project) => {
      const state = this.load();
      const hasProject = state.projects.some((p) => p.id === project.id);
      const projects = hasProject
        ? state.projects.map((p) => (p.id === project.id ? project : p))
        : [...state.projects, project];
      this.save({ ...state, projects });
      return project;
    },
  };

  documentStore = {
    addDocuments: (documents: UploadDocument[]) => {
      const state = this.load();
      this.save({ ...state, documents: [...state.documents, ...documents] });
    },
    getDocumentsByProject: (projectId: string) =>
      this.load().documents.filter((document) => document.projectId === projectId),
  };
}

export default function App() {
  const lemma = useMemo(() => new LemmaSDK(), []);
  const [user, setUser] = useState<User | null>(null);
  const [projects, setProjects] = useState<Project[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [newProjectName, setNewProjectName] = useState("");
  const [newProjectDescription, setNewProjectDescription] = useState("");
  const [noteInput, setNoteInput] = useState("");
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [signinName, setSigninName] = useState("Demo Lead");
  const [signinEmail, setSigninEmail] = useState("demo@deadline-rescue.ai");
  const [toast, setToast] = useState("");

  useEffect(() => {
    const current = lemma.auth.currentUser();
    if (current) {
      setUser(current);
      const loadedProjects = lemma.datastore.getProjects();
      setProjects(loadedProjects);
      if (loadedProjects[0]) setActiveProjectId(loadedProjects[0].id);
    }
  }, [lemma]);

  useEffect(() => {
    if (!toast) return;
    const timeout = setTimeout(() => setToast(""), 2200);
    return () => clearTimeout(timeout);
  }, [toast]);

  const activeProject = projects.find((project) => project.id === activeProjectId) ?? projects[0];
  const activeDocuments = activeProject ? lemma.documentStore.getDocumentsByProject(activeProject.id) : [];

  const analytics = activeProject
    ? summarizeProject(activeProject)
    : {
        total: 0,
        completed: 0,
        blocked: 0,
        overdue: 0,
        upcoming: 0,
      };

  const searchResults = activeProject
    ? runKnowledgeSearch(searchQuery, activeProject, activeDocuments)
    : { tasks: [], documents: [] };

  const handleSignIn = (event: FormEvent) => {
    event.preventDefault();
    if (!signinEmail.trim()) return;
    const signedUser = lemma.auth.signIn(signinName, signinEmail);
    const loadedProjects = lemma.datastore.getProjects();
    setProjects(loadedProjects);
    setUser(signedUser);
    if (loadedProjects[0]) setActiveProjectId(loadedProjects[0].id);
  };

  const handleCreateProject = (event: FormEvent) => {
    event.preventDefault();
    if (!newProjectName.trim()) return;
    const project: Project = {
      id: uid(),
      name: newProjectName.trim(),
      description: newProjectDescription.trim() || "AI-rescued execution workspace",
      createdAt: new Date().toISOString(),
      members: [user?.name || "Owner", "Design", "Engineering", "Marketing"],
      tasks: [],
      milestones: [],
      risks: [],
      notifications: [],
      healthScore: 100,
    };
    lemma.datastore.saveProject(project);
    const loadedProjects = lemma.datastore.getProjects();
    setProjects(loadedProjects);
    setActiveProjectId(project.id);
    setNewProjectName("");
    setNewProjectDescription("");
    setToast("Project created");
  };

  const handleAnalyze = async () => {
    if (!activeProject) return;
    if (!uploadedFiles.length && !noteInput.trim()) {
      setToast("Upload files or add notes first");
      return;
    }

    const uploadedDocuments: UploadDocument[] = [];
    for (const file of uploadedFiles) {
      const content = await extractFileContent(file);
      uploadedDocuments.push({
        id: uid(),
        projectId: activeProject.id,
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        content,
        uploadedAt: new Date().toISOString(),
      });
    }
    if (noteInput.trim()) {
      uploadedDocuments.push({
        id: uid(),
        projectId: activeProject.id,
        name: `Meeting Notes ${new Date().toLocaleDateString()}.txt`,
        mimeType: "text/plain",
        content: noteInput,
        uploadedAt: new Date().toISOString(),
      });
    }

    lemma.documentStore.addDocuments(uploadedDocuments);
    const extractedTasks = uploadedDocuments.flatMap((document) =>
      documentIntelligenceAgent(document, activeProject.members),
    );
    const plannedTasks = projectPlannerAgent([...activeProject.tasks, ...extractedTasks]);
    const predictedRisks = riskPredictionAgent(plannedTasks);
    const reminders = reminderAgent(plannedTasks, activeProject.id);

    const mergedProject: Project = {
      ...activeProject,
      tasks: plannedTasks,
      risks: predictedRisks,
      milestones: buildMilestones(plannedTasks),
      notifications: [...reminders, ...activeProject.notifications],
      healthScore: calculateHealthScore(plannedTasks, predictedRisks),
    };

    lemma.datastore.saveProject(mergedProject);
    const loadedProjects = lemma.datastore.getProjects();
    setProjects(loadedProjects);
    setUploadedFiles([]);
    setNoteInput("");
    setToast("AI agents extracted tasks and refreshed risk forecast");
  };

  const updateTaskStatus = (taskId: string, status: TaskStatus) => {
    if (!activeProject) return;
    const tasks = activeProject.tasks.map((task) => (task.id === taskId ? { ...task, status } : task));
    const risks = riskPredictionAgent(tasks);
    const project: Project = {
      ...activeProject,
      tasks,
      risks,
      healthScore: calculateHealthScore(tasks, risks),
    };
    lemma.datastore.saveProject(project);
    setProjects(lemma.datastore.getProjects());
  };

  const sendNotification = (notificationId: string) => {
    if (!activeProject) return;
    const notifications = activeProject.notifications.map((notification) =>
      notification.id === notificationId ? { ...notification, sentAt: new Date().toISOString() } : notification,
    );
    const project = { ...activeProject, notifications };
    lemma.datastore.saveProject(project);
    setProjects(lemma.datastore.getProjects());
    setToast("Reminder sent");
  };

  const downloadReport = () => {
    if (!activeProject) return;
    const report = reportAgent(activeProject, activeDocuments);
    const blob = new Blob([report], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${activeProject.name.replace(/\s+/g, "-").toLowerCase()}-weekly-report.md`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!user) {
    return (
      <main className="min-h-screen bg-slate-950 px-6 py-16 text-slate-100">
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="mx-auto grid w-full max-w-6xl gap-10 lg:grid-cols-[1.2fr_1fr]"
        >
          <div className="space-y-6">
            <p className="text-sm uppercase tracking-[0.2em] text-cyan-300">AI Deadline Rescue</p>
            <h1 className="text-5xl font-semibold leading-tight">
              AI Deadline Rescue keeps projects out of the danger zone.
            </h1>
            <p className="max-w-xl text-slate-300">
              Upload chaotic notes, docs, chats, and screenshots. Our AI agents convert them into plans,
              track risk in real time, and draft follow-ups before deadlines slip.
            </p>
          </div>
          <form onSubmit={handleSignIn} className="space-y-4 border border-slate-800 bg-slate-900/80 p-6">
            <h2 className="text-xl font-semibold">Sign in</h2>
            <label className="block text-sm text-slate-300">
              Name
              <input
                className="mt-1 w-full border border-slate-700 bg-slate-950 px-3 py-2 outline-none focus:border-cyan-400"
                value={signinName}
                onChange={(event) => setSigninName(event.target.value)}
                required
              />
            </label>
            <label className="block text-sm text-slate-300">
              Email
              <input
                className="mt-1 w-full border border-slate-700 bg-slate-950 px-3 py-2 outline-none focus:border-cyan-400"
                type="email"
                value={signinEmail}
                onChange={(event) => setSigninEmail(event.target.value)}
                required
              />
            </label>
            <button className="w-full bg-cyan-400 px-4 py-2 font-semibold text-slate-950 transition hover:bg-cyan-300">
              Enter Workspace
            </button>
          </form>
        </motion.section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 px-6 py-4">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-300">AI Deadline Rescue</p>
            <h1 className="text-lg font-semibold">Execution Command Center</h1>
          </div>
          <div className="flex items-center gap-4 text-sm">
            <span className="text-slate-300">{user.name}</span>
            <button
              onClick={() => {
                lemma.auth.signOut();
                setUser(null);
              }}
              className="border border-slate-700 px-3 py-1 hover:border-cyan-300"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid w-full max-w-7xl gap-6 px-6 py-6 lg:grid-cols-[320px_1fr]">
        <aside className="space-y-6">
          <section className="space-y-3 border border-slate-800 bg-slate-900/70 p-4">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-cyan-300">Projects</h2>
            <div className="space-y-2">
              {projects.map((project) => (
                <button
                  key={project.id}
                  onClick={() => setActiveProjectId(project.id)}
                  className={`w-full border px-3 py-2 text-left text-sm transition ${
                    project.id === activeProject?.id
                      ? "border-cyan-400 bg-cyan-400/10"
                      : "border-slate-700 hover:border-slate-500"
                  }`}
                >
                  <p className="font-medium">{project.name}</p>
                  <p className="text-xs text-slate-400">Health {project.healthScore}%</p>
                </button>
              ))}
            </div>
          </section>

          <section className="border border-slate-800 bg-slate-900/70 p-4">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-cyan-300">New project</h2>
            <form onSubmit={handleCreateProject} className="space-y-3">
              <input
                className="w-full border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-cyan-400"
                placeholder="Project name"
                value={newProjectName}
                onChange={(event) => setNewProjectName(event.target.value)}
              />
              <textarea
                className="h-20 w-full border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-cyan-400"
                placeholder="Scope summary"
                value={newProjectDescription}
                onChange={(event) => setNewProjectDescription(event.target.value)}
              />
              <button className="w-full bg-cyan-400 px-3 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300">
                Create
              </button>
            </form>
          </section>
        </aside>

        <div className="space-y-6">
          {activeProject && (
            <>
              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className="border border-slate-800 bg-slate-900/70 p-5"
              >
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-semibold">{activeProject.name}</h2>
                    <p className="text-sm text-slate-300">{activeProject.description}</p>
                  </div>
                  <div className="w-full max-w-xs">
                    <div className="mb-1 flex justify-between text-xs text-slate-300">
                      <span>Project health</span>
                      <span>{activeProject.healthScore}%</span>
                    </div>
                    <div className="h-2 bg-slate-800">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${activeProject.healthScore}%` }}
                        transition={{ duration: 0.6 }}
                        className={`h-2 ${activeProject.healthScore > 75 ? "bg-emerald-400" : activeProject.healthScore > 45 ? "bg-amber-400" : "bg-rose-400"}`}
                      />
                    </div>
                  </div>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  <Metric label="Total tasks" value={analytics.total} />
                  <Metric label="Completed" value={analytics.completed} />
                  <Metric label="Blocked" value={analytics.blocked} />
                  <Metric label="Overdue" value={analytics.overdue} />
                  <Metric label="Upcoming (7d)" value={analytics.upcoming} />
                </div>
              </motion.section>

              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.08 }}
                className="grid gap-6 lg:grid-cols-[1.2fr_1fr]"
              >
                <div className="space-y-3 border border-slate-800 bg-slate-900/70 p-5">
                  <h3 className="font-semibold">Upload - Analyze - Plan</h3>
                  <p className="text-sm text-slate-300">
                    Supports PDF, DOCX, screenshots, notes, and chat exports. AI agents extract tasks, owners,
                    dependencies, deadlines, and risks.
                  </p>
                  <input
                    multiple
                    type="file"
                    onChange={(event) => setUploadedFiles(Array.from(event.target.files ?? []))}
                    className="w-full text-sm file:mr-3 file:border-0 file:bg-slate-800 file:px-3 file:py-2 file:text-slate-100"
                  />
                  {!!uploadedFiles.length && (
                    <p className="text-xs text-slate-400">{uploadedFiles.length} file(s) staged for analysis</p>
                  )}
                  <textarea
                    className="h-24 w-full border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-cyan-400"
                    placeholder="Paste meeting notes or email threads"
                    value={noteInput}
                    onChange={(event) => setNoteInput(event.target.value)}
                  />
                  <button
                    onClick={handleAnalyze}
                    className="bg-cyan-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-cyan-300"
                  >
                    Run AI Agents
                  </button>
                </div>

                <div className="space-y-3 border border-slate-800 bg-slate-900/70 p-5">
                  <h3 className="font-semibold">Risk Prediction Agent</h3>
                  <AnimatePresence mode="popLayout">
                    {activeProject.risks.length ? (
                      activeProject.risks.map((risk) => (
                        <motion.div
                          layout
                          key={risk.id}
                          initial={{ opacity: 0, x: 20 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -20 }}
                          className="border border-slate-700 p-3 text-sm"
                        >
                          <p className="font-medium capitalize text-rose-300">{risk.level} risk</p>
                          <p className="text-slate-300">{risk.reason}</p>
                        </motion.div>
                      ))
                    ) : (
                      <p className="text-sm text-slate-300">No active risks detected.</p>
                    )}
                  </AnimatePresence>
                  <button
                    onClick={downloadReport}
                    className="w-full border border-cyan-400 px-4 py-2 text-sm text-cyan-300 hover:bg-cyan-400/10"
                  >
                    Download Weekly Report
                  </button>
                </div>
              </motion.section>

              <section className="space-y-3 border border-slate-800 bg-slate-900/70 p-5">
                <h3 className="font-semibold">Kanban Board</h3>
                <div className="grid gap-4 lg:grid-cols-4">
                  {statusColumns.map((column) => (
                    <div key={column.id} className="space-y-2 border border-slate-800 bg-slate-950/40 p-3">
                      <p className="text-sm font-semibold text-cyan-300">{column.label}</p>
                      {activeProject.tasks
                        .filter((task) => task.status === column.id)
                        .map((task) => (
                          <motion.div
                            layout
                            key={task.id}
                            className="space-y-2 border border-slate-700 p-2 text-sm"
                            whileHover={{ y: -2 }}
                          >
                            <p className="font-medium">{task.title}</p>
                            <p className="text-xs text-slate-400">
                              {task.owner} • due {displayDate(task.dueDate)} • {task.priority}
                            </p>
                            <div className="flex flex-wrap gap-1">
                              {statusColumns.map((nextColumn) => (
                                <button
                                  key={nextColumn.id}
                                  onClick={() => updateTaskStatus(task.id, nextColumn.id)}
                                  className={`border px-2 py-1 text-[11px] ${
                                    task.status === nextColumn.id
                                      ? "border-cyan-400 text-cyan-300"
                                      : "border-slate-700 text-slate-400"
                                  }`}
                                >
                                  {nextColumn.label}
                                </button>
                              ))}
                            </div>
                          </motion.div>
                        ))}
                    </div>
                  ))}
                </div>
              </section>

              <section className="grid gap-6 lg:grid-cols-2">
                <div className="space-y-3 border border-slate-800 bg-slate-900/70 p-5">
                  <h3 className="font-semibold">Timeline and Milestones</h3>
                  <div className="space-y-3">
                    {activeProject.milestones.map((milestone) => (
                      <div key={milestone.id} className="border border-slate-700 p-3">
                        <p className="font-medium">{milestone.title}</p>
                        <p className="text-xs text-slate-400">{displayDate(milestone.date)}</p>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2">
                    {activeProject.tasks
                      .slice()
                      .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())
                      .map((task) => (
                        <div key={task.id}>
                          <div className="mb-1 flex justify-between text-xs">
                            <span>{task.title}</span>
                            <span>{displayDate(task.dueDate)}</span>
                          </div>
                          <div className="h-1.5 bg-slate-800">
                            <div
                              className="h-1.5 bg-cyan-400"
                              style={{ width: `${timelineCompletion(task.dueDate, task.status)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                  </div>
                </div>

                <div className="space-y-4 border border-slate-800 bg-slate-900/70 p-5">
                  <h3 className="font-semibold">Search and Notifications</h3>
                  <input
                    placeholder="Search tasks, risks, or uploaded docs"
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    className="w-full border border-slate-700 bg-slate-950 px-3 py-2 text-sm outline-none focus:border-cyan-400"
                  />
                  {!!searchQuery && (
                    <div className="space-y-2 text-sm">
                      <p className="text-cyan-300">Task matches: {searchResults.tasks.length}</p>
                      {searchResults.tasks.slice(0, 3).map((task) => (
                        <p key={task.id} className="border border-slate-700 p-2">
                          {task.title}
                        </p>
                      ))}
                      <p className="text-cyan-300">Document matches: {searchResults.documents.length}</p>
                    </div>
                  )}

                  <div className="space-y-2">
                    {activeProject.notifications.slice(0, 5).map((notification) => (
                      <motion.div
                        key={notification.id}
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="border border-slate-700 p-3 text-sm"
                      >
                        <p>{notification.message}</p>
                        <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
                          <span>Owner: {notification.targetOwner}</span>
                          {notification.sentAt ? (
                            <span className="text-emerald-300">Sent {displayDate(notification.sentAt)}</span>
                          ) : (
                            <button
                              onClick={() => sendNotification(notification.id)}
                              className="border border-cyan-400 px-2 py-1 text-cyan-300"
                            >
                              Send reminder
                            </button>
                          )}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </div>
              </section>

              <section className="border border-slate-800 bg-slate-900/70 p-5">
                <h3 className="font-semibold">Daily Summary</h3>
                <p className="mt-2 text-sm text-slate-300">{dailySummary(activeProject)}</p>
              </section>
            </>
          )}
        </div>
      </div>

      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 30 }}
            className="fixed bottom-5 right-5 border border-cyan-400 bg-slate-900 px-4 py-2 text-sm text-cyan-200"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="border border-slate-700 p-3">
      <p className="text-xs text-slate-400">{label}</p>
      <p className="text-2xl font-semibold">{value}</p>
    </div>
  );
}

function uid() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).slice(2);
}

function normalizeDate(value: string): string {
  return new Date(value).toISOString();
}

function displayDate(value: string): string {
  return new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function calculateHealthScore(tasks: Task[], risks: Risk[]): number {
  if (!tasks.length) return 100;
  const total = tasks.length;
  const completed = tasks.filter((task) => task.status === "done").length;
  const blocked = tasks.filter((task) => task.status === "blocked").length;
  const overdue = tasks.filter((task) => task.status !== "done" && isOverdue(task.dueDate)).length;
  const riskPenalty = risks.filter((risk) => risk.level === "high").length * 8 + risks.length * 3;
  const raw = Math.round((completed / total) * 70 + ((total - blocked - overdue) / total) * 30 - riskPenalty);
  return Math.max(12, Math.min(99, raw));
}

function summarizeProject(project: Project) {
  const total = project.tasks.length;
  const completed = project.tasks.filter((task) => task.status === "done").length;
  const blocked = project.tasks.filter((task) => task.status === "blocked").length;
  const overdue = project.tasks.filter((task) => task.status !== "done" && isOverdue(task.dueDate)).length;
  const upcoming = project.tasks.filter((task) => daysUntil(task.dueDate) >= 0 && daysUntil(task.dueDate) <= 7).length;
  return { total, completed, blocked, overdue, upcoming };
}

function runKnowledgeSearch(query: string, project: Project, docs: UploadDocument[]) {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return { tasks: [], documents: [] };
  return {
    tasks: project.tasks.filter(
      (task) =>
        task.title.toLowerCase().includes(normalized) ||
        task.description.toLowerCase().includes(normalized) ||
        task.owner.toLowerCase().includes(normalized),
    ),
    documents: docs.filter(
      (document) =>
        document.name.toLowerCase().includes(normalized) || document.content.toLowerCase().includes(normalized),
    ),
  };
}

async function extractFileContent(file: File): Promise<string> {
  const textLike =
    file.type.startsWith("text/") || /\.(txt|md|json|csv|xml|html|eml)$/i.test(file.name.toLowerCase());
  if (textLike) return file.text();
  return `Uploaded ${file.name}. This is a binary format (${file.type || "unknown"}). AI inferred likely project tasks from filename and context.`;
}

function documentIntelligenceAgent(document: UploadDocument, members: string[]): Task[] {
  const lines = document.content
    .split(/\n|\.|;/)
    .map((line) => line.trim())
    .filter(Boolean);
  const tasks: Task[] = [];

  lines.forEach((line, index) => {
    if (!/(action|task|todo|fix|ship|prepare|review|publish|create|build)/i.test(line)) return;

    const ownerMatch = line.match(/owner\s*[:\-]\s*([A-Za-z ]+)/i) ?? line.match(/@([A-Za-z]+)/);
    const owner = ownerMatch?.[1]?.trim() || members[index % members.length] || "Unassigned";
    const dueDate = parseDateFromText(line) || predictDueDate(index);

    const priority: TaskPriority = /critical|urgent|asap/i.test(line)
      ? "critical"
      : /high|important/i.test(line)
        ? "high"
        : /low|later/i.test(line)
          ? "low"
          : "medium";

    tasks.push({
      id: uid(),
      projectId: document.projectId,
      title: line.replace(/(owner|deadline|due|risk).*$/i, "").trim().slice(0, 88),
      description: `Extracted by Document Intelligence Agent from ${document.name}`,
      owner,
      dueDate,
      priority,
      status: "todo",
      dependencies: [],
      sourceDocumentId: document.id,
      aiConfidence: 0.78,
    });
  });

  if (!tasks.length) {
    tasks.push({
      id: uid(),
      projectId: document.projectId,
      title: `Review ${document.name} and convert notes into execution tasks`,
      description: "Fallback extraction when explicit actions are missing.",
      owner: members[0] || "Unassigned",
      dueDate: predictDueDate(2),
      priority: "medium",
      status: "todo",
      dependencies: [],
      sourceDocumentId: document.id,
      aiConfidence: 0.61,
    });
  }

  return tasks;
}

function projectPlannerAgent(tasks: Task[]): Task[] {
  const sorted = tasks
    .slice()
    .sort((a, b) => priorityWeight(b.priority) - priorityWeight(a.priority) || daysUntil(a.dueDate) - daysUntil(b.dueDate));

  return sorted.map((task, index) => {
    const previous = sorted[index - 1];
    const dependencies = new Set(task.dependencies);
    if (previous && priorityWeight(task.priority) <= priorityWeight(previous.priority) && index % 3 === 0) {
      dependencies.add(previous.id);
    }
    return {
      ...task,
      dueDate: task.dueDate ? normalizeDate(task.dueDate) : predictDueDate(index),
      dependencies: [...dependencies],
      owner: task.owner || ["Alex", "Sam", "Jordan", "Riley"][index % 4],
    };
  });
}

function riskPredictionAgent(tasks: Task[]): Risk[] {
  const risks: Risk[] = [];
  const blocked = tasks.filter((task) => task.status === "blocked");
  if (blocked.length) {
    risks.push({
      id: uid(),
      level: "high",
      reason: `${blocked.length} blocked task(s) are actively reducing delivery confidence.`,
      impactedTaskIds: blocked.map((task) => task.id),
    });
  }

  const overdue = tasks.filter((task) => task.status !== "done" && isOverdue(task.dueDate));
  if (overdue.length) {
    risks.push({
      id: uid(),
      level: "high",
      reason: `${overdue.length} task(s) are overdue and need immediate owner escalation.`,
      impactedTaskIds: overdue.map((task) => task.id),
    });
  }

  const upcomingCritical = tasks.filter(
    (task) => task.status !== "done" && task.priority === "critical" && daysUntil(task.dueDate) <= 2,
  );
  if (upcomingCritical.length) {
    risks.push({
      id: uid(),
      level: "medium",
      reason: "Critical tasks are due in <= 48 hours and require close monitoring.",
      impactedTaskIds: upcomingCritical.map((task) => task.id),
    });
  }

  return risks;
}

function reminderAgent(tasks: Task[], projectId: string): NotificationItem[] {
  return tasks
    .filter((task) => task.status !== "done" && (task.status === "blocked" || daysUntil(task.dueDate) <= 2))
    .slice(0, 6)
    .map((task) => ({
      id: uid(),
      projectId,
      message: `${task.owner}, please update "${task.title}" before ${displayDate(task.dueDate)}.`,
      targetOwner: task.owner,
      createdAt: new Date().toISOString(),
    }));
}

function reportAgent(project: Project, docs: UploadDocument[]): string {
  const analytics = summarizeProject(project);
  const completedRatio = analytics.total ? Math.round((analytics.completed / analytics.total) * 100) : 0;

  return `# ${project.name} - Weekly AI Deadline Rescue Report

## Executive Summary
- Health score: ${project.healthScore}%
- Completion: ${analytics.completed}/${analytics.total} (${completedRatio}%)
- Blocked tasks: ${analytics.blocked}
- Overdue tasks: ${analytics.overdue}

## Priority Tasks
${project.tasks
  .filter((task) => task.status !== "done")
  .slice(0, 8)
  .map((task) => `- ${task.title} | owner: ${task.owner} | due: ${displayDate(task.dueDate)} | ${task.status}`)
  .join("\n")}

## Risk Outlook
${project.risks.map((risk) => `- [${risk.level.toUpperCase()}] ${risk.reason}`).join("\n") || "- No major risks detected."}

## Knowledge Ingested
- Documents in project memory: ${docs.length}
- Last generated: ${new Date().toLocaleString()}

Generated by Report Agent.
`;
}

function buildMilestones(tasks: Task[]): Milestone[] {
  if (!tasks.length) return [];
  const sorted = tasks
    .slice()
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());
  const chunks = [sorted.slice(0, 3), sorted.slice(3, 6), sorted.slice(6, 9)].filter((group) => group.length);
  return chunks.map((group, index) => ({
    id: uid(),
    title: ["Execution Setup", "Delivery Stabilization", "Launch Wrap-up"][index] || `Milestone ${index + 1}`,
    date: group[group.length - 1].dueDate,
    taskIds: group.map((task) => task.id),
  }));
}

function dailySummary(project: Project): string {
  const overdue = project.tasks.filter((task) => task.status !== "done" && isOverdue(task.dueDate));
  const blocked = project.tasks.filter((task) => task.status === "blocked");
  const doneToday = project.tasks.filter((task) => task.status === "done").length;
  const nextDeadline = project.tasks
    .filter((task) => task.status !== "done")
    .sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime())[0];

  return `Today: ${doneToday} task(s) complete, ${blocked.length} blocked, ${overdue.length} overdue. Next priority is "${
    nextDeadline?.title || "none"
  }" due ${nextDeadline ? displayDate(nextDeadline.dueDate) : "soon"}.`; 
}

function parseDateFromText(text: string): string | null {
  const explicit = text.match(/(20\d{2}-\d{2}-\d{2})/);
  if (explicit) return normalizeDate(explicit[1]);
  const lower = text.toLowerCase();
  if (lower.includes("tomorrow")) return predictDueDate(1);
  if (lower.includes("next week")) return predictDueDate(7);
  if (lower.includes("friday")) return nextWeekday(5);
  return null;
}

function nextWeekday(targetWeekday: number): string {
  const now = new Date();
  const days = (targetWeekday + 7 - now.getDay()) % 7 || 7;
  return new Date(now.getTime() + days * 86400000).toISOString();
}

function predictDueDate(index: number): string {
  return new Date(Date.now() + (index + 2) * 86400000).toISOString();
}

function daysUntil(date: string): number {
  return Math.floor((new Date(date).getTime() - Date.now()) / 86400000);
}

function isOverdue(date: string): boolean {
  return daysUntil(date) < 0;
}

function priorityWeight(priority: TaskPriority): number {
  if (priority === "critical") return 4;
  if (priority === "high") return 3;
  if (priority === "medium") return 2;
  return 1;
}

function timelineCompletion(dueDate: string, status: TaskStatus): number {
  if (status === "done") return 100;
  const remaining = Math.max(0, Math.min(100, 100 - daysUntil(dueDate) * 10));
  return remaining;
}
