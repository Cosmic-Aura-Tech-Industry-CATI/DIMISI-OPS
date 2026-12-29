/**
 * Rewards service — backed by localStorage (`dimisi-rewards` and
 * `dimisi-reward-claims`) until a backend Rewards API is available.
 *
 * Currency rule: 5 Points = 1 Coin (`POINTS_PER_COIN = 5`).
 * Existing legacy localStorage entries containing `pointsCost` / `pointsSpent`
 * are safely migrated in-memory when read.
 */

import {
  POINTS_PER_COIN,
  coinsToPoints,
  type ClaimRewardInput,
  type RewardClaim,
  type RewardItem,
  type RewardPayload,
} from "../types";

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

/** Migrate legacy RewardItem records that still store `pointsCost` instead of `coinCost`. */
function normalizeReward(raw: unknown): RewardItem | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = typeof r.id === "string" ? r.id : "";
  const title = typeof r.title === "string" ? r.title : "";
  if (!id || !title) return null;

  let coinCost = 0;
  if (typeof r.coinCost === "number" && Number.isFinite(r.coinCost) && r.coinCost > 0) {
    coinCost = Math.floor(r.coinCost);
  } else if (
    typeof r.pointsCost === "number" &&
    Number.isFinite(r.pointsCost) &&
    r.pointsCost > 0
  ) {
    coinCost = Math.max(1, Math.ceil(r.pointsCost / POINTS_PER_COIN));
  }
  if (coinCost <= 0) return null;

  const creator =
    r.createdBy && typeof r.createdBy === "object"
      ? (r.createdBy as RewardItem["createdBy"])
      : { name: "Admin" };

  return {
    id,
    title,
    description: typeof r.description === "string" ? r.description : undefined,
    imageUrl: typeof r.imageUrl === "string" ? r.imageUrl : undefined,
    link: typeof r.link === "string" ? r.link : undefined,
    coinCost,
    isActive: typeof r.isActive === "boolean" ? r.isActive : true,
    createdBy: creator,
    createdAt: typeof r.createdAt === "string" ? r.createdAt : new Date().toISOString(),
    updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : undefined,
  };
}

/** Migrate legacy RewardClaim records that only store `pointsSpent`. */
function normalizeClaim(raw: unknown): RewardClaim | null {
  if (!raw || typeof raw !== "object") return null;
  const c = raw as Record<string, unknown>;
  const id = typeof c.id === "string" ? c.id : "";
  const rewardId = typeof c.rewardId === "string" ? c.rewardId : "";
  if (!id || !rewardId) return null;

  let coinsSpent = 0;
  let pointsEquivalent = 0;

  if (typeof c.coinsSpent === "number" && Number.isFinite(c.coinsSpent) && c.coinsSpent >= 0) {
    coinsSpent = Math.floor(c.coinsSpent);
    pointsEquivalent =
      typeof c.pointsEquivalent === "number" && Number.isFinite(c.pointsEquivalent)
        ? Math.max(0, Math.floor(c.pointsEquivalent))
        : coinsToPoints(coinsSpent);
  } else if (
    typeof c.pointsSpent === "number" &&
    Number.isFinite(c.pointsSpent) &&
    c.pointsSpent > 0
  ) {
    pointsEquivalent = Math.floor(c.pointsSpent);
    coinsSpent = Math.max(1, Math.ceil(pointsEquivalent / POINTS_PER_COIN));
  }

  return {
    id,
    rewardId,
    rewardTitle: typeof c.rewardTitle === "string" ? c.rewardTitle : "Reward",
    coinsSpent,
    pointsEquivalent,
    employeeId: typeof c.employeeId === "string" ? c.employeeId : "",
    employeeName: typeof c.employeeName === "string" ? c.employeeName : "Employee",
    status: "claimed",
    claimedAt: typeof c.claimedAt === "string" ? c.claimedAt : new Date().toISOString(),
  };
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

export function formatCoins(coins: number): string {
  const safe = Math.max(0, Math.floor(Number.isFinite(coins) ? coins : 0));
  return `${safe.toLocaleString()} ${safe === 1 ? "Coin" : "Coins"}`;
}

export function getRewards(): RewardItem[] {
  const raw = readJsonArray<unknown>(REWARDS_STORAGE_KEY);
  const items = raw
    .map(normalizeReward)
    .filter((item): item is RewardItem => item !== null);
  return items.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );
}

export function getRewardById(id: string): RewardItem | null {
  return getRewards().find((r) => r.id === id) ?? null;
}

export function createReward(payload: RewardPayload): RewardItem {
  const coinCost = Math.floor(Number(payload.coinCost));
  if (!Number.isFinite(coinCost) || coinCost <= 0) {
    throw new Error("Coin cost must be a positive whole number.");
  }

  const now = new Date().toISOString();
  const reward: RewardItem = {
    id: generateId("rwd"),
    title: payload.title.trim(),
    description: payload.description?.trim() || undefined,
    imageUrl: payload.imageUrl?.trim() || undefined,
    link: payload.link?.trim() || undefined,
    coinCost,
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

  const coinCost = Math.floor(Number(payload.coinCost));
  if (!Number.isFinite(coinCost) || coinCost <= 0) {
    throw new Error("Coin cost must be a positive whole number.");
  }

  const prev = existing[index];
  const updated: RewardItem = {
    ...prev,
    title: payload.title.trim(),
    description: payload.description?.trim() || undefined,
    imageUrl: payload.imageUrl?.trim() || undefined,
    link: payload.link?.trim() || undefined,
    coinCost,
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
  const raw = readJsonArray<unknown>(REWARD_CLAIMS_STORAGE_KEY);
  const items = raw
    .map(normalizeClaim)
    .filter((item): item is RewardClaim => item !== null);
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
    (sum, c) => sum + (Number.isFinite(c.pointsEquivalent) ? c.pointsEquivalent : 0),
    0,
  );
}

export function getSpentCoinsByEmployee(employeeId: string): number {
  if (!employeeId) return 0;
  return getClaimsByEmployee(employeeId).reduce(
    (sum, c) => sum + (Number.isFinite(c.coinsSpent) ? c.coinsSpent : 0),
    0,
  );
}

export function claimReward({
  reward,
  employeeId,
  employeeName,
  availableCoins,
}: ClaimRewardInput): RewardClaim {
  if (!employeeId) {
    throw new Error("Unable to identify the current employee.");
  }
  if (!Number.isFinite(availableCoins) || availableCoins < reward.coinCost) {
    throw new Error("Insufficient Coins to claim this reward.");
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
    coinsSpent: reward.coinCost,
    pointsEquivalent: coinsToPoints(reward.coinCost),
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
  getSpentCoinsByEmployee,
  claimReward,
};
