import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  CalendarDays,
  CheckCircle2,
  Download,
  FileText,
  FolderKanban,
  Loader2,
  MessageSquare,
  Paperclip,
  Search,
  Send,
  Sparkles,
  UserMinus,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { UserAvatar } from "@/components/user-avatar";
import { useEmployeesQuery } from "@/features/employees";
import { cn } from "@/lib/utils";
import {
  MAX_PROJECT_ATTACHMENT_BYTES,
  PROJECT_PRIORITY_META,
  PROJECT_STATUS_META,
  UPDATE_STATUS_META,
  formatFileSize,
  formatProjectDate,
  formatProjectDateTime,
  memberMatchesIdentifier,
  triggerProjectAttachmentDownload,
  validateProjectAttachmentFile,
} from "../services/project-workspace.service";
import type {
  AddProjectUpdatePayload,
  ProjectAttachment,
  ProjectAuthorRole,
  ProjectMember,
  ProjectUpdate,
  ProjectWorkspace,
  ReviewProjectUpdatePayload,
} from "../types";
import { authUserToProjectMember } from "./project-form-dialog";

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("Could not read file."));
    };
    reader.onerror = () => reject(new Error("Could not read file."));
    reader.readAsDataURL(file);
  });
}

export interface ProjectDetailDialogProps {
  project: ProjectWorkspace | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "admin" | "employee";
  currentUser: {
    id: string;
    empId?: string;
    email?: string;
    name: string;
    role: ProjectAuthorRole;
  };
  onAddUpdate: (projectId: string, payload: AddProjectUpdatePayload) => Promise<void>;
  onReviewUpdate?: (
    projectId: string,
    updateId: string,
    review: ReviewProjectUpdatePayload,
  ) => Promise<void>;
  onAwardPoints?: (
    projectId: string,
    employeeId: string,
    pointsDelta: number,
    note?: string,
  ) => Promise<void>;
  onAssignMembers?: (projectId: string, members: ProjectMember[]) => Promise<void>;
  onRemoveMember?: (projectId: string, employeeId: string) => Promise<void>;
}

export function ProjectDetailDialog({
  project,
  open,
  onOpenChange,
  mode,
  currentUser,
  onAddUpdate,
  onReviewUpdate,
  onAwardPoints,
  onAssignMembers,
  onRemoveMember,
}: ProjectDetailDialogProps) {
  const [activeTab, setActiveTab] = useState<"updates" | "members">("updates");

  // Employee/Admin update submission state
  const [message, setMessage] = useState("");
  const [attachment, setAttachment] = useState<ProjectAttachment | undefined>(undefined);
  const [attachmentError, setAttachmentError] = useState<string | null>(null);
  const [isSubmittingUpdate, setIsSubmittingUpdate] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Admin inline review state
  const [reviewingId, setReviewingId] = useState<string | null>(null);
  const [reviewFeedback, setReviewFeedback] = useState("");
  const [reviewPoints, setReviewPoints] = useState("");
  const [isSavingReview, setIsSavingReview] = useState(false);

  // Admin inline award points state
  const [awardingMemberId, setAwardingMemberId] = useState<string | null>(null);
  const [awardDelta, setAwardDelta] = useState("");
  const [awardNote, setAwardNote] = useState("");
  const [isAwarding, setIsAwarding] = useState(false);

  // Admin add-member picker state
  const [showMemberPicker, setShowMemberPicker] = useState(false);
  const [pickerSearch, setPickerSearch] = useState("");
  const [pickerSelected, setPickerSelected] = useState<Set<string>>(new Set());
  const [isSavingMembers, setIsSavingMembers] = useState(false);

  const { data: employeesData, isLoading: employeesLoading } = useEmployeesQuery(
    { limit: 100 },
    { enabled: open && mode === "admin" && showMemberPicker },
  );

  const employees = useMemo(
    () => (employeesData?.employees ?? []).filter((e) => e.isActive !== false),
    [employeesData?.employees],
  );

  const filteredPickerEmployees = useMemo(() => {
    const query = pickerSearch.trim().toLowerCase();
    if (!query) return employees;
    return employees.filter((e) =>
      `${e.name ?? ""} ${e.empId ?? ""} ${e.email ?? ""}`
        .toLowerCase()
        .includes(query),
    );
  }, [employees, pickerSearch]);

  if (!project) return null;

  const statusMeta = PROJECT_STATUS_META[project.status];
  const priorityMeta = PROJECT_PRIORITY_META[project.priority];
  const myMemberRecord = project.members.find((m) =>
    memberMatchesIdentifier(m, [currentUser.id, currentUser.empId, currentUser.email]),
  );

  const handleOpenPicker = () => {
    setPickerSelected(new Set(project.members.map((m) => m.employeeId)));
    setPickerSearch("");
    setShowMemberPicker(true);
  };

  const handleSaveMembers = async () => {
    if (!onAssignMembers) return;
    setIsSavingMembers(true);
    try {
      const existingMap = new Map(project.members.map((m) => [m.employeeId, m]));
      const nextMembers: ProjectMember[] = [];
      for (const id of pickerSelected) {
        const emp = employees.find((item) => {
          const rec = item as unknown as Record<string, unknown>;
          return String(item.id || rec._id || item.empId || item.email || "") === id;
        });
        if (emp) {
          nextMembers.push(authUserToProjectMember(emp, existingMap.get(id)));
        } else if (existingMap.has(id)) {
          nextMembers.push(existingMap.get(id)!);
        }
      }
      await onAssignMembers(project.id, nextMembers);
      toast.success("Project members updated.");
      setShowMemberPicker(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update members.");
    } finally {
      setIsSavingMembers(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const err = validateProjectAttachmentFile(file);
    if (err) {
      setAttachmentError(err);
      return;
    }

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setAttachment({ name: file.name, size: file.size, type: file.type, dataUrl });
      setAttachmentError(null);
    } catch (readErr) {
      setAttachmentError(
        readErr instanceof Error ? readErr.message : "Could not attach file.",
      );
    }
  };

  const handleSubmitUpdate = async (e: FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    setIsSubmittingUpdate(true);
    try {
      await onAddUpdate(project.id, {
        authorId: currentUser.empId || currentUser.id,
        authorName: currentUser.name,
        authorRole: currentUser.role,
        message: message.trim(),
        attachment,
      });
      setMessage("");
      setAttachment(undefined);
      setAttachmentError(null);
      toast.success("Update submitted.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to submit update.");
    } finally {
      setIsSubmittingUpdate(false);
    }
  };

  const handleStartReview = (update: ProjectUpdate) => {
    setReviewingId(update.id);
    setReviewFeedback(update.reviewFeedback ?? "");
    setReviewPoints(update.pointsAwarded ? String(update.pointsAwarded) : "");
  };

  const handleSubmitReview = async (
    updateId: string,
    status: "approved" | "changes_requested",
  ) => {
    if (!onReviewUpdate) return;
    const pts = reviewPoints.trim() ? Math.max(0, Math.floor(Number(reviewPoints))) : undefined;
    if (reviewPoints.trim() && (Number.isNaN(Number(reviewPoints)) || Number(reviewPoints) < 0)) {
      toast.error("Points awarded must be a non-negative number.");
      return;
    }
    setIsSavingReview(true);
    try {
      await onReviewUpdate(project.id, updateId, {
        status,
        feedback: reviewFeedback.trim() || undefined,
        pointsAwarded: pts,
      });
      toast.success(status === "approved" ? "Update approved." : "Changes requested.");
      setReviewingId(null);
      setReviewFeedback("");
      setReviewPoints("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to review update.");
    } finally {
      setIsSavingReview(false);
    }
  };

  const handleAwardSubmit = async (employeeId: string) => {
    if (!onAwardPoints) return;
    const delta = Math.floor(Number(awardDelta));
    if (!awardDelta.trim() || !Number.isFinite(delta) || delta === 0) {
      toast.error("Enter a non-zero whole number (e.g., 10 or -5).");
      return;
    }
    setIsAwarding(true);
    try {
      await onAwardPoints(project.id, employeeId, delta, awardNote.trim() || undefined);
      toast.success(`Points ${delta > 0 ? "awarded" : "adjusted"} (${delta > 0 ? `+${delta}` : delta}).`);
      setAwardingMemberId(null);
      setAwardDelta("");
      setAwardNote("");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update points.");
    } finally {
      setIsAwarding(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="glass-strong flex max-h-[90vh] flex-col overflow-hidden rounded-[4px] border-border p-0 sm:max-w-2xl">
        {/* Header */}
        <DialogHeader className="border-b border-border/60 p-6 pb-4">
          <div className="flex flex-wrap items-center gap-1.5 pb-1">
            <Badge
              variant="outline"
              className={cn("rounded-[2px] text-[11px] font-medium", statusMeta.className)}
            >
              {statusMeta.label}
            </Badge>
            <Badge
              variant="outline"
              className={cn("rounded-[2px] text-[11px] font-medium", priorityMeta.className)}
            >
              {priorityMeta.label}
            </Badge>
            {mode === "employee" && myMemberRecord && (
              <Badge
                variant="outline"
                className="gap-1 rounded-[2px] border-[#E8BC94]/40 bg-primary/15 text-[11px] font-semibold tabular-nums text-[var(--primary-ink)]"
              >
                <Sparkles className="h-3 w-3" />
                My points: {myMemberRecord.awardedPoints} pts
              </Badge>
            )}
          </div>
          <DialogTitle className="flex items-center gap-2 font-display text-xl">
            <FolderKanban className="h-5 w-5 shrink-0 text-[var(--primary-ink)]" />
            <span className="truncate">{project.title}</span>
          </DialogTitle>
          <DialogDescription className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays className="h-3.5 w-3.5" />
              Deadline: {formatProjectDate(project.deadline)}
            </span>
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Users className="h-3.5 w-3.5" />
              {project.members.length} assigned
            </span>
          </DialogDescription>
        </DialogHeader>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto p-6 pt-4">
          {/* Overview description */}
          <p className="whitespace-pre-line text-sm text-muted-foreground">
            {project.description}
          </p>

          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as "updates" | "members")}
            className="mt-5 space-y-4"
          >
            <TabsList className="glass rounded-[3px] p-1">
              <TabsTrigger value="updates" className="gap-1.5 rounded-[2px] text-xs">
                <MessageSquare className="h-3.5 w-3.5" />
                Work Updates ({project.updates.length})
              </TabsTrigger>
              <TabsTrigger value="members" className="gap-1.5 rounded-[2px] text-xs">
                <Users className="h-3.5 w-3.5" />
                Members ({project.members.length})
              </TabsTrigger>
            </TabsList>

            {/* WORK UPDATES TAB */}
            <TabsContent value="updates" className="mt-0 space-y-4">
              {/* Post update form */}
              <form
                onSubmit={handleSubmitUpdate}
                className="space-y-3 rounded-[3px] border border-border/70 bg-secondary/30 p-4"
              >
                <Label htmlFor="prj-update-msg" className="text-xs font-medium">
                  {mode === "admin" ? "Post Project Update" : "Submit Work Update"}
                </Label>
                <Textarea
                  id="prj-update-msg"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Share progress, deliverables, blockers, or links..."
                  rows={2}
                  className="rounded-[3px] text-sm"
                />

                {attachment && (
                  <div className="flex items-center justify-between gap-2 rounded-[2px] border border-border/60 bg-background/60 px-2.5 py-1.5 text-xs">
                    <span className="flex min-w-0 items-center gap-1.5 truncate">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--primary-ink)]" />
                      <span className="truncate">{attachment.name}</span>
                      <span className="text-muted-foreground">
                        ({formatFileSize(attachment.size)})
                      </span>
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachment(undefined)}
                      className="rounded-[2px] p-0.5 text-muted-foreground hover:text-foreground"
                      aria-label="Remove attachment"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                {attachmentError && (
                  <p className="text-xs text-destructive">{attachmentError}</p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => fileInputRef.current?.click()}
                      className="h-8 gap-1.5 rounded-[3px] text-xs"
                    >
                      <Paperclip className="h-3.5 w-3.5" />
                      Attach File
                    </Button>
                    <span className="text-[11px] text-muted-foreground">
                      Max {formatFileSize(MAX_PROJECT_ATTACHMENT_BYTES)}
                    </span>
                  </div>

                  <Button
                    type="submit"
                    size="sm"
                    disabled={!message.trim() || isSubmittingUpdate}
                    className="h-8 gap-1.5 rounded-[3px] text-xs"
                  >
                    {isSubmittingUpdate ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    Submit Update
                  </Button>
                </div>
              </form>

              {/* Updates feed */}
              {project.updates.length === 0 ? (
                <div className="rounded-[3px] border border-dashed border-border/70 py-8 text-center text-xs text-muted-foreground">
                  No updates submitted yet. Post the first update above.
                </div>
              ) : (
                <ul className="space-y-3">
                  {project.updates.map((upd) => {
                    const uMeta = UPDATE_STATUS_META[upd.status];
                    const isReviewing = reviewingId === upd.id;
                    const hasFile = Boolean(
                      upd.attachment && (upd.attachment.dataUrl || upd.attachment.url),
                    );

                    return (
                      <li
                        key={upd.id}
                        className="rounded-[3px] border border-border/70 bg-secondary/20 p-4 space-y-2.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <UserAvatar
                              name={upd.authorName}
                              className="h-7 w-7"
                              fallbackClassName="text-[10px]"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-foreground">
                                {upd.authorName}{" "}
                                <span className="font-normal capitalize text-muted-foreground">
                                  ({upd.authorRole})
                                </span>
                              </p>
                              <p className="text-[11px] text-muted-foreground">
                                {formatProjectDateTime(upd.createdAt)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {typeof upd.pointsAwarded === "number" && upd.pointsAwarded > 0 && (
                              <Badge
                                variant="outline"
                                className="gap-1 rounded-[2px] border-[#E8BC94]/40 bg-primary/15 text-[10px] font-semibold tabular-nums text-[var(--primary-ink)]"
                              >
                                <Sparkles className="h-2.5 w-2.5" />+{upd.pointsAwarded} pts
                              </Badge>
                            )}
                            <Badge
                              variant="outline"
                              className={cn("rounded-[2px] text-[10px] font-medium", uMeta.className)}
                            >
                              {uMeta.label}
                            </Badge>
                          </div>
                        </div>

                        <p className="whitespace-pre-line text-sm text-foreground/95">
                          {upd.message}
                        </p>

                        {hasFile && upd.attachment && (
                          <button
                            type="button"
                            onClick={() => triggerProjectAttachmentDownload(upd.attachment!)}
                            className="inline-flex items-center gap-1.5 rounded-[2px] border border-border/70 bg-background/60 px-2.5 py-1 text-xs text-foreground transition-colors hover:border-primary/50"
                          >
                            <Download className="h-3.5 w-3.5 text-[var(--primary-ink)]" />
                            <span>{upd.attachment.name}</span>
                            <span className="text-muted-foreground">
                              ({formatFileSize(upd.attachment.size)})
                            </span>
                          </button>
                        )}

                        {upd.reviewFeedback && (
                          <div className="rounded-[2px] border border-border/60 bg-background/50 px-3 py-2 text-xs">
                            <span className="font-medium text-foreground">Review feedback: </span>
                            <span className="text-muted-foreground">{upd.reviewFeedback}</span>
                          </div>
                        )}

                        {/* Admin review controls */}
                        {mode === "admin" && onReviewUpdate && (
                          <div className="pt-1">
                            {!isReviewing ? (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => handleStartReview(upd)}
                                className="h-7 gap-1 rounded-[2px] px-2.5 text-[11px]"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                {upd.status === "pending_review" ? "Review Update" : "Update Review"}
                              </Button>
                            ) : (
                              <div className="mt-2 space-y-2 rounded-[3px] border border-border/70 bg-background/70 p-3">
                                <Textarea
                                  value={reviewFeedback}
                                  onChange={(e) => setReviewFeedback(e.target.value)}
                                  placeholder="Optional feedback for the employee..."
                                  rows={2}
                                  className="rounded-[3px] text-xs"
                                />
                                <div className="flex flex-wrap items-center gap-2">
                                  <div className="flex items-center gap-1.5">
                                    <Label htmlFor={`pts-${upd.id}`} className="text-[11px] whitespace-nowrap">
                                      Award pts:
                                    </Label>
                                    <Input
                                      id={`pts-${upd.id}`}
                                      type="number"
                                      min={0}
                                      step={1}
                                      value={reviewPoints}
                                      onChange={(e) => setReviewPoints(e.target.value)}
                                      placeholder="0"
                                      className="h-7 w-20 rounded-[2px] text-xs tabular-nums"
                                    />
                                  </div>
                                  <div className="ml-auto flex items-center gap-1.5">
                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="sm"
                                      onClick={() => setReviewingId(null)}
                                      className="h-7 rounded-[2px] px-2 text-[11px]"
                                    >
                                      Cancel
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      disabled={isSavingReview}
                                      onClick={() =>
                                        handleSubmitReview(upd.id, "changes_requested")
                                      }
                                      className="h-7 rounded-[2px] border-destructive/40 px-2.5 text-[11px] text-destructive hover:bg-destructive/10"
                                    >
                                      Request Changes
                                    </Button>
                                    <Button
                                      type="button"
                                      size="sm"
                                      disabled={isSavingReview}
                                      onClick={() => handleSubmitReview(upd.id, "approved")}
                                      className="h-7 rounded-[2px] px-2.5 text-[11px]"
                                    >
                                      Approve
                                    </Button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabsContent>

            {/* MEMBERS TAB */}
            <TabsContent value="members" className="mt-0 space-y-3">
              {mode === "admin" && onAssignMembers && (
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">
                    Award points separately per employee based on their project work.
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={handleOpenPicker}
                    className="h-8 gap-1.5 rounded-[3px] text-xs"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Manage Members
                  </Button>
                </div>
              )}

              {/* Inline member picker for Admin */}
              {mode === "admin" && showMemberPicker && (
                <div className="space-y-2.5 rounded-[3px] border border-primary/35 bg-secondary/35 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-foreground">
                      Select Employees ({pickerSelected.size})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowMemberPicker(false)}
                      className="text-muted-foreground hover:text-foreground"
                      aria-label="Close member picker"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={pickerSearch}
                      onChange={(e) => setPickerSearch(e.target.value)}
                      placeholder="Search employees..."
                      className="h-8 rounded-[3px] pl-8 text-xs"
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto rounded-[2px] border border-border/60 bg-background/50 p-1">
                    {employeesLoading ? (
                      <div className="flex items-center justify-center gap-2 py-4 text-xs text-muted-foreground">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Loading...
                      </div>
                    ) : (
                      <ul className="space-y-0.5">
                        {filteredPickerEmployees.map((emp) => {
                          const rec = emp as unknown as Record<string, unknown>;
                          const key = String(
                            emp.id || rec._id || emp.empId || emp.email || "",
                          );
                          return (
                            <li key={key}>
                              <label className="flex cursor-pointer items-center gap-2 rounded-[2px] px-2 py-1.5 text-xs hover:bg-muted/60">
                                <Checkbox
                                  checked={pickerSelected.has(key)}
                                  onCheckedChange={() =>
                                    setPickerSelected((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(key)) next.delete(key);
                                      else next.add(key);
                                      return next;
                                    })
                                  }
                                />
                                <span className="truncate font-medium">{emp.name}</span>
                                {emp.empId && (
                                  <span className="font-mono text-[10px] text-muted-foreground">
                                    {emp.empId}
                                  </span>
                                )}
                              </label>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowMemberPicker(false)}
                      className="h-7 rounded-[2px] text-xs"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      disabled={isSavingMembers}
                      onClick={handleSaveMembers}
                      className="h-7 rounded-[2px] text-xs"
                    >
                      Save Members
                    </Button>
                  </div>
                </div>
              )}

              {project.members.length === 0 ? (
                <div className="rounded-[3px] border border-dashed border-border/70 py-8 text-center text-xs text-muted-foreground">
                  No employees assigned to this project yet.
                </div>
              ) : (
                <ul className="space-y-2.5">
                  {project.members.map((member) => {
                    const isAwardingThis = awardingMemberId === member.employeeId;
                    return (
                      <li
                        key={member.employeeId}
                        className="rounded-[3px] border border-border/70 bg-secondary/20 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <UserAvatar
                              name={member.name}
                              image={member.avatar ?? null}
                              className="h-9 w-9"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-foreground">
                                {member.name}
                              </p>
                              <p className="truncate text-[11px] text-muted-foreground">
                                {[member.empId, member.department]
                                  .filter(Boolean)
                                  .join(" · ") || member.email || "Employee"}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <Badge
                              variant="outline"
                              className="gap-1 rounded-[2px] border-[#E8BC94]/40 bg-primary/15 px-2 py-0.5 text-xs font-semibold tabular-nums text-[var(--primary-ink)]"
                            >
                              <Sparkles className="h-3 w-3" />
                              {member.awardedPoints} pts
                            </Badge>

                            {mode === "admin" && onAwardPoints && (
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                  setAwardingMemberId(
                                    isAwardingThis ? null : member.employeeId,
                                  );
                                  setAwardDelta("");
                                  setAwardNote("");
                                }}
                                className="h-7 rounded-[2px] px-2 text-[11px]"
                              >
                                Award Points
                              </Button>
                            )}

                            {mode === "admin" && onRemoveMember && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={async () => {
                                  try {
                                    await onRemoveMember(project.id, member.employeeId);
                                    toast.success(`Removed ${member.name}.`);
                                  } catch (err) {
                                    toast.error(
                                      err instanceof Error
                                        ? err.message
                                        : "Failed to remove member.",
                                    );
                                  }
                                }}
                                className="h-7 w-7 rounded-[2px] p-0 text-muted-foreground hover:text-destructive"
                                aria-label={`Remove ${member.name}`}
                              >
                                <UserMinus className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        </div>

                        {mode === "admin" && isAwardingThis && (
                          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/50 pt-3">
                            <Input
                              type="number"
                              step={1}
                              value={awardDelta}
                              onChange={(e) => setAwardDelta(e.target.value)}
                              placeholder="+10 or -5"
                              className="h-8 w-24 rounded-[2px] text-xs tabular-nums"
                            />
                            <Input
                              value={awardNote}
                              onChange={(e) => setAwardNote(e.target.value)}
                              placeholder="Optional note (e.g., Great UI delivery)"
                              className="h-8 flex-1 min-w-[160px] rounded-[2px] text-xs"
                            />
                            <Button
                              type="button"
                              size="sm"
                              disabled={isAwarding}
                              onClick={() => handleAwardSubmit(member.employeeId)}
                              className="h-8 gap-1 rounded-[2px] px-3 text-xs"
                            >
                              {isAwarding && <Loader2 className="h-3 w-3 animate-spin" />}
                              Save
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="sm"
                              onClick={() => setAwardingMemberId(null)}
                              className="h-8 rounded-[2px] px-2 text-xs"
                            >
                              Cancel
                            </Button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </TabsContent>
          </Tabs>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-border/60 p-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="rounded-[3px]"
          >
            Close
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
