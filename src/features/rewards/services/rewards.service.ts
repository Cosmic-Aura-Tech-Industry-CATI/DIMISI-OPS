/**
 * Rewards service — backed by localStorage (`dimisi-rewards` and
 * `dimisi-reward-claims`) until a backend Rewards API is available.
 *
 * Structured so swapping to an HTTP API later only requires updating
 * this file while keeping hooks and UI components unchanged.
 */

import type { ClaimRewardInput, RewardClaim, RewardItem, RewardPayload } from "../types";

export const REWARDS_STORAGE_KEY = "dimisi-rewards";
export const REWARD_CLAIMS_STORAGE_KEY = "dimisi-reward-claims";
export const REWARDS_UPDATED_EVENT = "dimisi-rewards-updated";

/** Safe max size for an uploaded reward image stored as a data URL in localStorage. */
export const MAX_REWARD_IMAGE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB
export const ALLOWED_REWARD_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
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

function dispatchRewardsUpdated(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(REWARDS_UPDATED_EVENT));
}

function readJsonArray<T>(key: string): T[] {
  if (!isBrowser()) return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(key: string, items: T[]): void {
  if (!isBrowser()) return;
  try {
    window.localStorage.setItem(key, JSON.stringify(items));
    dispatchRewardsUpdated();
  } catch (err) {
    if (err instanceof DOMException && err.name === "QuotaExceededError") {
      throw new Error(
        "Browser storage quota exceeded. Try using a smaller image or an external image URL.",
      );
    }
    throw new Error("Failed to save reward data to browser storage.");
  }
}

export function isValidHttpUrl(value?: string): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isValidImageSrc(value?: string): boolean {
  if (!value) return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith("data:image/")) return true;
  return isValidHttpUrl(trimmed);
}

export function validateRewardImageFile(file: File): string | null {
  if (!ALLOWED_REWARD_IMAGE_TYPES.includes(file.type)) {
    return "Please upload a PNG, JPG, WebP, or GIF image.";
  }
  if (file.size > MAX_REWARD_IMAGE_BYTES) {
    return "Image exceeds the 1.5 MB browser storage limit. Please compress it or paste an image URL.";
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

export function formatClaimDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function formatClaimDateTime(iso: string): string {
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

export function getRewards(): RewardItem[] {
  const items = readJsonArray<RewardItem>(REWARDS_STORAGE_KEY);
  return items.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function getRewardById(id: string): RewardItem | null {
  return getRewards().find((r) => r.id === id) ?? null;
}

export function createReward(payload: RewardPayload): RewardItem {
  const pointsCost = Math.floor(Number(payload.pointsCost));
  if (!Number.isFinite(pointsCost) || pointsCost <= 0) {
    throw new Error("Points cost must be a positive whole number.");
  }

  const now = new Date().toISOString();
  const reward: RewardItem = {
    id: generateId("rwd"),
    title: payload.title.trim(),
    description: payload.description?.trim() || undefined,
    imageUrl: payload.imageUrl?.trim() || undefined,
    link: payload.link?.trim() || undefined,
    pointsCost,
    isActive: payload.isActive ?? true,
    createdBy: payload.createdBy ?? { name: "Admin" },
    createdAt: now,
  };

  const existing = getRewards();
  writeJsonArray(REWARDS_STORAGE_KEY, [reward, ...existing]);
  return reward;
}

export function updateReward(id: string, payload: RewardPayload): RewardItem {
  const existing = getRewards();
  const index = existing.findIndex((r) => r.id === id);
  if (index === -1) {
    throw new Error("Reward not found.");
  }

  const pointsCost = Math.floor(Number(payload.pointsCost));
  if (!Number.isFinite(pointsCost) || pointsCost <= 0) {
    throw new Error("Points cost must be a positive whole number.");
  }

  const prev = existing[index];
  const updated: RewardItem = {
    ...prev,
    title: payload.title.trim(),
    description: payload.description?.trim() || undefined,
    imageUrl: payload.imageUrl?.trim() || undefined,
    link: payload.link?.trim() || undefined,
    pointsCost,
    isActive: payload.isActive ?? prev.isActive,
    updatedAt: new Date().toISOString(),
  };

  const next = [...existing];
  next[index] = updated;
  writeJsonArray(REWARDS_STORAGE_KEY, next);
  return updated;
}

export function deleteReward(id: string): void {
  const existing = getRewards();
  const next = existing.filter((r) => r.id !== id);
  writeJsonArray(REWARDS_STORAGE_KEY, next);
}

export function getClaims(): RewardClaim[] {
  const items = readJsonArray<RewardClaim>(REWARD_CLAIMS_STORAGE_KEY);
  return items.sort(
    (a, b) => new Date(b.claimedAt).getTime() - new Date(a.claimedAt).getTime(),
  );
}

export function getClaimsByEmployee(employeeId: string): RewardClaim[] {
  if (!employeeId) return [];
  return getClaims().filter((c) => c.employeeId === employeeId);
}

export function getSpentPointsByEmployee(employeeId: string): number {
  if (!employeeId) return 0;
  return getClaimsByEmployee(employeeId).reduce(
    (sum, c) => sum + (Number.isFinite(c.pointsSpent) ? c.pointsSpent : 0),
    0,
  );
}

export function claimReward({
  reward,
  employeeId,
  employeeName,
  availablePoints,
}: ClaimRewardInput): RewardClaim {
  if (!employeeId) {
    throw new Error("Unable to identify the current employee.");
  }
  if (!Number.isFinite(availablePoints) || availablePoints < reward.pointsCost) {
    throw new Error("Insufficient points to claim this reward.");
  }

  const existing = getClaims();
  const alreadyClaimed = existing.some(
    (c) => c.rewardId === reward.id && c.employeeId === employeeId,
  );
  if (alreadyClaimed) {
    throw new Error("You have already claimed this reward.");
  }

  const claim: RewardClaim = {
    id: generateId("clm"),
    rewardId: reward.id,
    rewardTitle: reward.title,
    pointsSpent: reward.pointsCost,
    employeeId,
    employeeName: employeeName || "Employee",
    status: "claimed",
    claimedAt: new Date().toISOString(),
  };

  writeJsonArray(REWARD_CLAIMS_STORAGE_KEY, [claim, ...existing]);
  return claim;
}

export const rewardsService = {
  getRewards,
  getRewardById,
  createReward,
  updateReward,
  deleteReward,
  getClaims,
  getClaimsByEmployee,
  getSpentPointsByEmployee,
  claimReward,
};
