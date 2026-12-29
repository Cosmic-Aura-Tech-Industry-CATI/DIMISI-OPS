export type ProjectStatus = "active" | "in_review" | "completed" | "on_hold";
export type ProjectPriority = "low" | "medium" | "high" | "urgent";
export type ProjectUpdateStatus = "pending_review" | "approved" | "changes_requested";
export type ProjectAuthorRole = "admin" | "director" | "employee" | "intern";

export interface ProjectAttachment {
  name: string;
  size: number;
  type: string;
  dataUrl?: string;
  url?: string;
}

export interface ProjectCreator {
  id?: string;
  name: string;
  role?: string;
}

export interface ProjectMember {
  employeeId: string;
  empId?: string;
  name: string;
  email?: string;
  department?: string;
  avatar?: string;
  assignedAt: string;
  awardedPoints: number;
}

export interface ProjectUpdate {
  id: string;
  projectId: string;
  authorId: string;
  authorName: string;
  authorRole: ProjectAuthorRole;
  message: string;
  attachment?: ProjectAttachment;
  status: ProjectUpdateStatus;
  reviewFeedback?: string;
  pointsAwarded?: number;
  createdAt: string;
  reviewedAt?: string;
}

export interface ProjectWorkspace {
  id: string;
  title: string;
  description: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  deadline?: string;
  members: ProjectMember[];
  updates: ProjectUpdate[];
  createdBy: ProjectCreator;
  createdAt: string;
  updatedAt?: string;
}

export interface ProjectWorkspacePayload {
  title: string;
  description: string;
  status: ProjectStatus;
  priority: ProjectPriority;
  deadline?: string;
  members?: ProjectMember[];
  createdBy?: ProjectCreator;
}

export interface AddProjectUpdatePayload {
  authorId: string;
  authorName: string;
  authorRole: ProjectAuthorRole;
  message: string;
  attachment?: ProjectAttachment;
}

export interface ReviewProjectUpdatePayload {
  status: "approved" | "changes_requested";
  feedback?: string;
  pointsAwarded?: number;
}
