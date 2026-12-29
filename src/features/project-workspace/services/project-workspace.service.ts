/**
 * Project Workspace service — backed by localStorage (`dimisi-project-workspaces`)
 * until a backend Project Workspace API is available.
 *
 * Structured so swapping to an HTTP API later only requires updating
 * this file while keeping hooks and UI components unchanged.
 */

import type {
  AddProjectUpdatePayload,
  ProjectAttachment,
  ProjectMember,
  ProjectPriority,
  ProjectStatus,
  ProjectUpdate,
  ProjectUpdateStatus,
  ProjectWorkspace,
  ProjectWorkspacePayload,
  ReviewProjectUpdatePayload,
} from "../types";

export const PROJECT_WORKSPACES_STORAGE_KEY = "dimisi-project-workspaces";
export const PROJECT_WORKSPACES_UPDATED_EVENT = "dimisi-project-workspaces-updated";

/** Safe max size for an update attachment stored as a data URL in localStorage. */
export const MAX_PROJECT_ATTACHMENT_BYTES = 2 * 1024 * 1024; // 2 MB
export const ALLOWED_PROJECT_ATTACHMENT_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
  ".txt",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".zip",
];

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof window.localStorage !== "undefined";
}

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function dispatchUpdated(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(PROJECT_WORKSPACES_UPDATED_EVENT));
}

function readAll(): ProjectWorkspace[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(PROJECT_WORKSPACES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ProjectWorkspace[]) : [];
  } catch {
    return [];
  }
}

function writeAll(items: ProjectWorkspace[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(PROJECT_WORKSPACES_STORAGE_KEY, JSON.stringify(items));
    dispatchUpdated();
  } catch (err) {
    if (err instanceof DOMException && err.name === "QuotaExceededError") {
      throw new Error(
        "Browser storage quota exceeded. Remove older large attachments and try again.",
      );
    }
    throw new Error("Failed to save project workspace data to browser storage.");
  }
}

export function memberMatchesIdentifier(
  member: ProjectMember,
  identifiers: Array<string | undefined | null>,
): boolean {
  const normalized = identifiers
    .map((v) => (v ?? "").trim().toLowerCase())
    .filter(Boolean);
  if (normalized.length === 0) return false;

  const memberVals = [member.employeeId, member.empId, member.email]
    .map((v) => (v ?? "").trim().toLowerCase())
    .filter(Boolean);

  return memberVals.some((mv) => normalized.includes(mv));
}

export function validateProjectAttachmentFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  const hasAllowedExt = ALLOWED_PROJECT_ATTACHMENT_EXTENSIONS.some((ext) =>
    lower.endsWith(ext),
  );
  if (!hasAllowedExt) {
    return `Unsupported file type. Allowed: ${ALLOWED_PROJECT_ATTACHMENT_EXTENSIONS.join(", ")}.`;
  }
  if (file.size > MAX_PROJECT_ATTACHMENT_BYTES) {
    return "File exceeds the 2 MB browser storage limit.";
  }
  return null;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  return `${(kb / 1024).toFixed(2)} MB`;
}

export function formatProjectDate(dateStr?: string): string {
  if (!dateStr) return "No deadline";
  const isIsoDate = /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
  const date = isIsoDate ? new Date(`${dateStr}T00:00:00`) : new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatProjectDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function triggerProjectAttachmentDownload(attachment: ProjectAttachment): void {
  const href = attachment.dataUrl || attachment.url;
  if (!href) return;
  const link = document.createElement("a");
  link.href = href;
  link.download = attachment.name || "attachment";
  link.rel = "noopener noreferrer";
  if (!attachment.dataUrl) link.target = "_blank";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export const PROJECT_STATUS_META: Record<
  ProjectStatus,
  { label: string; className: string }
> = {
  active: {
    label: "Active",
    className: "border-primary/35 bg-primary/15 text-[var(--primary-ink)]",
  },
  in_review: {
    label: "In Review",
    className: "border-warning/35 bg-warning/15 text-warning",
  },
  completed: {
    label: "Completed",
    className: "border-success/35 bg-success/15 text-success",
  },
  on_hold: {
    label: "On Hold",
    className: "border-border bg-muted/70 text-muted-foreground",
  },
};

export const PROJECT_PRIORITY_META: Record<
  ProjectPriority,
  { label: string; className: string }
> = {
  low: {
    label: "Low",
    className: "border-border bg-muted/60 text-muted-foreground",
  },
  medium: {
    label: "Medium",
    className: "border-info/35 bg-info/15 text-info",
  },
  high: {
    label: "High",
    className: "border-warning/35 bg-warning/15 text-warning",
  },
  urgent: {
    label: "Urgent",
    className: "border-destructive/35 bg-destructive/15 text-destructive",
  },
};

export const UPDATE_STATUS_META: Record<
  ProjectUpdateStatus,
  { label: string; className: string }
> = {
  pending_review: {
    label: "Pending Review",
    className: "border-warning/35 bg-warning/15 text-warning",
  },
  approved: {
    label: "Approved",
    className: "border-success/35 bg-success/15 text-success",
  },
  changes_requested: {
    label: "Changes Requested",
    className: "border-destructive/35 bg-destructive/15 text-destructive",
  },
};

export function getProjects(): ProjectWorkspace[] {
  const items = readAll();
  return items.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function getProjectById(id: string): ProjectWorkspace | null {
  return getProjects().find((p) => p.id === id) ?? null;
}

export function getProjectsForEmployee(
  employeeId: string,
  extraIdentifiers: Array<string | undefined | null> = [],
): ProjectWorkspace[] {
  const allIds = [employeeId, ...extraIdentifiers];
  if (allIds.every((v) => !v || !v.trim())) return [];
  return getProjects().filter((project) =>
    project.members.some((m) => memberMatchesIdentifier(m, allIds)),
  );
}

export function createProject(payload: ProjectWorkspacePayload): ProjectWorkspace {
  const now = new Date().toISOString();
  const project: ProjectWorkspace = {
    id: generateId("prj"),
    title: payload.title.trim(),
    description: payload.description.trim(),
    status: payload.status,
    priority: payload.priority,
    deadline: payload.deadline?.trim() || undefined,
    members: (payload.members ?? []).map((m) => ({
      ...m,
      assignedAt: m.assignedAt || now,
      awardedPoints: Number.isFinite(m.awardedPoints) ? Math.max(0, m.awardedPoints) : 0,
    })),
    updates: [],
    createdBy: payload.createdBy ?? { name: "Admin" },
    createdAt: now,
  };

  const existing = getProjects();
  writeAll([project, ...existing]);
  return project;
}

export function updateProject(
  id: string,
  payload: ProjectWorkspacePayload,
): ProjectWorkspace {
  const existing = getProjects();
  const index = existing.findIndex((p) => p.id === id);
  if (index === -1) throw new Error("Project not found.");

  const prev = existing[index];
  const now = new Date().toISOString();

  // Preserve awardedPoints and assignedAt for already-assigned members
  const mergedMembers = payload.members
    ? payload.members.map((incoming) => {
        const match = prev.members.find(
          (m) => m.employeeId === incoming.employeeId,
        );
        return match
          ? { ...incoming, assignedAt: match.assignedAt, awardedPoints: match.awardedPoints }
          : {
              ...incoming,
              assignedAt: incoming.assignedAt || now,
              awardedPoints: Number.isFinite(incoming.awardedPoints)
                ? Math.max(0, incoming.awardedPoints)
                : 0,
            };
      })
    : prev.members;

  const updated: ProjectWorkspace = {
    ...prev,
    title: payload.title.trim(),
    description: payload.description.trim(),
    status: payload.status,
    priority: payload.priority,
    deadline: payload.deadline?.trim() || undefined,
    members: mergedMembers,
    updatedAt: now,
  };

  const next = [...existing];
  next[index] = updated;
  writeAll(next);
  return updated;
}

export function deleteProject(id: string): void {
  const existing = getProjects();
  writeAll(existing.filter((p) => p.id !== id));
}

export function assignMembers(
  projectId: string,
  members: ProjectMember[],
): ProjectWorkspace {
  const existing = getProjects();
  const index = existing.findIndex((p) => p.id === projectId);
  if (index === -1) throw new Error("Project not found.");

  const prev = existing[index];
  const now = new Date().toISOString();

  const merged = members.map((incoming) => {
    const match = prev.members.find((m) => m.employeeId === incoming.employeeId);
    return match
      ? { ...incoming, assignedAt: match.assignedAt, awardedPoints: match.awardedPoints }
      : {
          ...incoming,
          assignedAt: incoming.assignedAt || now,
          awardedPoints: Number.isFinite(incoming.awardedPoints)
            ? Math.max(0, incoming.awardedPoints)
            : 0,
        };
  });

  const updated: ProjectWorkspace = { ...prev, members: merged, updatedAt: now };
  const next = [...existing];
  next[index] = updated;
  writeAll(next);
  return updated;
}

export function removeMember(projectId: string, employeeId: string): ProjectWorkspace {
  const existing = getProjects();
  const index = existing.findIndex((p) => p.id === projectId);
  if (index === -1) throw new Error("Project not found.");

  const prev = existing[index];
  const updated: ProjectWorkspace = {
    ...prev,
    members: prev.members.filter((m) => m.employeeId !== employeeId),
    updatedAt: new Date().toISOString(),
  };
  const next = [...existing];
  next[index] = updated;
  writeAll(next);
  return updated;
}

export function addProjectUpdate(
  projectId: string,
  payload: AddProjectUpdatePayload,
): ProjectUpdate {
  const existing = getProjects();
  const index = existing.findIndex((p) => p.id === projectId);
  if (index === -1) throw new Error("Project not found.");

  const now = new Date().toISOString();
  const update: ProjectUpdate = {
    id: generateId("upd"),
    projectId,
    authorId: payload.authorId,
    authorName: payload.authorName,
    authorRole: payload.authorRole,
    message: payload.message.trim(),
    attachment: payload.attachment,
    status: "pending_review",
    createdAt: now,
  };

  const prev = existing[index];
  const updatedProject: ProjectWorkspace = {
    ...prev,
    updates: [update, ...prev.updates],
    updatedAt: now,
  };
  const next = [...existing];
  next[index] = updatedProject;
  writeAll(next);
  return update;
}

export function reviewProjectUpdate(
  projectId: string,
  updateId: string,
  review: ReviewProjectUpdatePayload,
): ProjectWorkspace {
  const existing = getProjects();
  const pIndex = existing.findIndex((p) => p.id === projectId);
  if (pIndex === -1) throw new Error("Project not found.");

  const prev = existing[pIndex];
  const uIndex = prev.updates.findIndex((u) => u.id === updateId);
  if (uIndex === -1) throw new Error("Update not found.");

  const prevUpdate = prev.updates[uIndex];
  const prevPoints = prevUpdate.pointsAwarded ?? 0;
  const incomingPoints =
    typeof review.pointsAwarded === "number" && Number.isFinite(review.pointsAwarded)
      ? Math.max(0, Math.floor(review.pointsAwarded))
      : prevPoints;
  const pointsDelta = incomingPoints - prevPoints;

  const now = new Date().toISOString();
  const updatedUpdate: ProjectUpdate = {
    ...prevUpdate,
    status: review.status,
    reviewFeedback: review.feedback?.trim() || undefined,
    pointsAwarded: incomingPoints > 0 ? incomingPoints : undefined,
    reviewedAt: now,
  };

  const nextUpdates = [...prev.updates];
  nextUpdates[uIndex] = updatedUpdate;

  // Apply pointsDelta to the update author's ProjectMember entry
  const nextMembers =
    pointsDelta !== 0
      ? prev.members.map((m) =>
          memberMatchesIdentifier(m, [prevUpdate.authorId])
            ? { ...m, awardedPoints: Math.max(0, m.awardedPoints + pointsDelta) }
            : m,
        )
      : prev.members;

  const updatedProject: ProjectWorkspace = {
    ...prev,
    members: nextMembers,
    updates: nextUpdates,
    updatedAt: now,
  };

  const next = [...existing];
  next[pIndex] = updatedProject;
  writeAll(next);
  return updatedProject;
}

export function awardMemberPoints(
  projectId: string,
  employeeId: string,
  pointsDelta: number,
  note?: string,
): ProjectWorkspace {
  if (!Number.isFinite(pointsDelta) || Math.floor(pointsDelta) === 0) {
    throw new Error("Enter a non-zero whole number of points.");
  }
  const delta = Math.floor(pointsDelta);

  const existing = getProjects();
  const pIndex = existing.findIndex((p) => p.id === projectId);
  if (pIndex === -1) throw new Error("Project not found.");

  const prev = existing[pIndex];
  const mIndex = prev.members.findIndex((m) => m.employeeId === employeeId);
  if (mIndex === -1) throw new Error("Member is not assigned to this project.");

  const nextMembers = [...prev.members];
  const target = nextMembers[mIndex];
  nextMembers[mIndex] = {
    ...target,
    awardedPoints: Math.max(0, target.awardedPoints + delta),
  };

  const now = new Date().toISOString();
  let nextUpdates = prev.updates;
  if (note?.trim()) {
    const adminNote: ProjectUpdate = {
      id: generateId("upd"),
      projectId,
      authorId: "admin",
      authorName: "Admin",
      authorRole: "admin",
      message: `${delta > 0 ? `+${delta}` : `${delta}`} pts to ${target.name}: ${note.trim()}`,
      status: "approved",
      pointsAwarded: delta > 0 ? delta : undefined,
      createdAt: now,
      reviewedAt: now,
    };
    nextUpdates = [adminNote, ...prev.updates];
  }

  const updatedProject: ProjectWorkspace = {
    ...prev,
    members: nextMembers,
    updates: nextUpdates,
    updatedAt: now,
  };

  const next = [...existing];
  next[pIndex] = updatedProject;
  writeAll(next);
  return updatedProject;
}

export const projectWorkspaceService = {
  getProjects,
  getProjectById,
  getProjectsForEmployee,
  createProject,
  updateProject,
  deleteProject,
  assignMembers,
  removeMember,
  addProjectUpdate,
  reviewProjectUpdate,
  awardMemberPoints,
};
