/**
 * Centralised query keys — keeps invalidation predictable.
 */

export const taskKeys = {
  all: ["tasks"] as const,
  lists: () => ["tasks", "list"] as const,
  list: (filters?: Record<string, unknown>) => ["tasks", "list", filters] as const,
  assigned: ["tasks", "assigned"] as const,
  pending: ["tasks", "pending"] as const,
  completed: ["tasks", "completed"] as const,
  reviewCenter: ["tasks", "review-center"] as const,
  details: () => ["tasks", "detail"] as const,
  detail: (id: string) => ["tasks", "detail", id] as const,
  stats: () => ["tasks", "stats"] as const,
};

export const queryKeys = {
  health: ["health"] as const,
  auth: {
    all: ["auth"] as const,
    session: ["auth", "session"] as const,
    me: ["auth", "me"] as const,
  },
  departments: {
    all: ["departments"] as const,
    list: () => ["departments", "list"] as const,
    detail: (id: string) => ["departments", "detail", id] as const,
  },
  designations: {
    all: ["designations"] as const,
    list: () => ["designations", "list"] as const,
    byDepartment: (departmentId: string) => ["designations", departmentId] as const,
    detail: (id: string) => ["designations", "detail", id] as const,
  },
  projects: {
    all: ["projects"] as const,
    list: (filters?: Record<string, unknown>) => ["projects", "list", filters] as const,
    detail: (id: string) => ["projects", "detail", id] as const,
  },
  tasks: {
    all: taskKeys.all,
    list: (filters?: Record<string, unknown>) => taskKeys.list(filters),
    detail: (id: string) => taskKeys.detail(id),
    assigned: () => taskKeys.assigned,
    pending: () => taskKeys.pending,
    completed: () => taskKeys.completed,
    reviewCenter: () => taskKeys.reviewCenter,
    stats: () => taskKeys.stats(),
  },
  admins: {
    all: ["admins"] as const,
    stats: () => ["admins", "stats"] as const,
    list: (filters?: Record<string, unknown>) => ["admins", "list", filters] as const,
    detail: (id: string) => ["admins", "detail", id] as const,
  },
  employees: {
    all: ["employees"] as const,
    list: (filters?: Record<string, unknown>) => ["employees", "list", filters] as const,
    detail: (id: string) => ["employees", "detail", id] as const,
  },
  leaderboard: {
    all: ["leaderboard"] as const,
    get: (limit?: number) => ["leaderboard", limit] as const,
  },
  meetings: {
    all: ["meetings"] as const,
    list: (filters?: Record<string, unknown>) => ["meetings", "list", filters] as const,
    detail: (id: string) => ["meetings", "detail", id] as const,
  },
  rewards: {
    all: ["rewards"] as const,
    list: (filters?: Record<string, unknown>) => ["rewards", "list", filters] as const,
    detail: (id: string) => ["rewards", "detail", id] as const,
  },
  accounts: {
    all: ["accounts"] as const,
    list: (filters?: Record<string, unknown>) => ["accounts", "list", filters] as const,
    stats: () => ["accounts", "stats"] as const,
    detail: (id: string) => ["accounts", "detail", id] as const,
  },
  notices: {
    all: ["notices"] as const,
    list: (filters?: Record<string, unknown>) => ["notices", "list", filters] as const,
    detail: (id: string) => ["notices", "detail", id] as const,
  },
  dashboard: {
    all: ["dashboard"] as const,
    overview: () => ["dashboard", "overview"] as const,
  },
  reports: {
    all: ["reports"] as const,
    overview: (timeframe?: string) => ["reports", "overview", timeframe] as const,
    employees: () => ["reports", "employees"] as const,
    tasks: (timeframe?: string) => ["reports", "tasks", timeframe] as const,
    projects: (timeframe?: string) => ["reports", "projects", timeframe] as const,
    departments: () => ["reports", "departments"] as const,
  },
  settings: {
    all: ["settings"] as const,
    preferences: () => ["settings", "preferences"] as const,
    workspace: () => ["settings", "workspace"] as const,
    sessions: () => ["settings", "sessions"] as const,
  },
  activity: {
    all: ["activity"] as const,
    personal: (filters?: Record<string, unknown>) => ["activity", "personal", filters] as const,
    admin: (filters?: Record<string, unknown>) => ["activity", "admin", filters] as const,
    org: (filters?: Record<string, unknown>) => ["activity", "org", filters] as const,
  },
  employeeDashboard: {
    all: ["employee-dashboard"] as const,
    tasksDeadlines: () => ["employee-dashboard", "tasks-deadlines"] as const,
    analytics: () => ["employee-dashboard", "analytics"] as const,
  },
  notifications: {
    all: ["notifications"] as const,
    list: (type?: string) => ["notifications", "list", type ?? "all"] as const,
  },
  search: {
    all: ["search"] as const,
    global: (query: string, limit?: number) => ["search", "global", query, limit] as const,
    users: (query: string, filters?: Record<string, unknown>) => ["search", "users", query, filters] as const,
    tasks: (query: string, filters?: Record<string, unknown>) => ["search", "tasks", query, filters] as const,
    projects: (query: string, filters?: Record<string, unknown>) => ["search", "projects", query, filters] as const,
  },
} as const;
