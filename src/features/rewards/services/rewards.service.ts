/**
 * Rewards service — backed by the real backend API (`/api/v1/rewards`):
 *   - GET    /api/v1/rewards          (all authenticated)
 *   - GET    /api/v1/rewards/:id      (all authenticated)
 *   - POST   /api/v1/rewards          (admin / director)
 *   - PATCH  /api/v1/rewards/:id      (admin / director)
 *   - DELETE /api/v1/rewards/:id      (admin / director)
 *   - POST   /api/v1/rewards/:id/buy  (all authenticated; auto converts 5 pts = 1 coin)
 *
 * Currency rule: 5 Points = 1 Coin (`POINTS_PER_COIN = 5`).
 */

import { apiClient, http } from "@/api/client/client";
import { API_ENDPOINTS } from "@/api/client/endpoints";
import {
  coinsToPoints,
  type BuyRewardResult,
  type ClaimRewardInput,
  type RewardClaim,
  type RewardItem,
  type RewardPayload,
} from "../types";

export const REWARD_CLAIMS_STORAGE_KEY = "dimisi-reward-claims";
export const REWARDS_UPDATED_EVENT = "dimisi-rewards-updated";

/** Safe max size for an uploaded reward image preview. */
export const MAX_REWARD_IMAGE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB
export const ALLOWED_REWARD_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
];

export interface RewardQueryFilters {
  page?: number;
  limit?: number;
  search?: string;
}

function resolveImageUrl(image: unknown): string | undefined {
  if (typeof image === "string" && image.trim()) return image.trim();
  if (image && typeof image === "object" && "url" in image) {
    const u = (image as { url?: unknown }).url;
    if (typeof u === "string" && u.trim()) return u.trim();
  }
  return undefined;
}

function mapRewardFromApi(raw: unknown): RewardItem | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const id = String(r._id ?? r.id ?? "").trim();
  const title = typeof r.title === "string" ? r.title.trim() : "";
  if (!id || !title) return null;

  const coinRaw = r.coin ?? r.coinCost ?? 0;
  const coinCost = Number.isFinite(Number(coinRaw)) ? Math.max(0, Math.floor(Number(coinRaw))) : 0;

  return {
    id,
    title,
    description: typeof r.description === "string" ? r.description : undefined,
    imageUrl: resolveImageUrl(r.image ?? r.imageUrl),
    link: typeof r.link === "string" ? r.link : undefined,
    coinCost,
    isActive: typeof r.isActive === "boolean" ? r.isActive : true,
    createdBy:
      r.createdBy && typeof r.createdBy === "object"
        ? {
            id: String((r.createdBy as Record<string, unknown>)._id ?? (r.createdBy as Record<string, unknown>).id ?? ""),
            name: String((r.createdBy as Record<string, unknown>).name ?? "Admin"),
            role:
              typeof (r.createdBy as Record<string, unknown>).role === "string"
                ? String((r.createdBy as Record<string, unknown>).role)
                : undefined,
          }
        : { name: "Admin" },
    createdAt: typeof r.createdAt === "string" ? r.createdAt : new Date().toISOString(),
    updatedAt: typeof r.updatedAt === "string" ? r.updatedAt : undefined,
  };
}

function extractRewardsArray(responseData: unknown): RewardItem[] {
  const data = responseData as Record<string, unknown> | unknown[] | null | undefined;
  const rawList = Array.isArray(data)
    ? data
    : Array.isArray((data as Record<string, unknown> | null)?.rewards)
      ? ((data as Record<string, unknown>).rewards as unknown[])
      : Array.isArray(
            ((data as Record<string, unknown> | null)?.data as Record<string, unknown> | null)
              ?.rewards,
          )
        ? (
            ((data as Record<string, unknown>).data as Record<string, unknown>)
              .rewards as unknown[]
          )
        : [];
  return rawList
    .map(mapRewardFromApi)
    .filter((item): item is RewardItem => item !== null);
}

function buildRewardPayload(payload: RewardPayload): Record<string, unknown> {
  const coin = Math.floor(Number(payload.coinCost));
  if (!Number.isFinite(coin) || coin <= 0) {
    throw new Error("Coin cost must be a positive whole number.");
  }
  const body: Record<string, unknown> = {
    title: payload.title.trim(),
    coin,
  };
  if (payload.imageUrl?.trim()) {
    body.image = payload.imageUrl.trim();
  }
  return body;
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
    return "Image exceeds the 1.5 MB limit. Please compress it or paste an image URL.";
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

function readLocalClaims(): RewardClaim[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(REWARD_CLAIMS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RewardClaim[]) : [];
  } catch {
    return [];
  }
}

function writeLocalClaims(items: RewardClaim[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(REWARD_CLAIMS_STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new CustomEvent(REWARDS_UPDATED_EVENT));
  } catch {
    // Ignore storage quota errors for optional local claim history cache
  }
}

export async function getRewards(filters?: RewardQueryFilters): Promise<RewardItem[]> {
  const res = await apiClient.get<unknown>(API_ENDPOINTS.rewards.list, {
    params: {
      page: filters?.page ?? 1,
      limit: filters?.limit ?? 100,
      ...(filters?.search ? { search: filters.search } : {}),
    },
  });
  return extractRewardsArray(res.data);
}

export async function getRewardById(id: string): Promise<RewardItem | null> {
  const res = await http.get<{ reward?: unknown; data?: { reward?: unknown } }>(
    API_ENDPOINTS.rewards.byId(id),
  );
  const raw = res?.reward ?? res?.data?.reward ?? res;
  return mapRewardFromApi(raw);
}

export async function createReward(payload: RewardPayload): Promise<RewardItem> {
  const body = buildRewardPayload(payload);
  const res = await http.post<{ reward?: unknown; data?: { reward?: unknown } }>(
    API_ENDPOINTS.rewards.create,
    body,
  );
  const raw = res?.reward ?? res?.data?.reward ?? res;
  const mapped = mapRewardFromApi(raw);
  if (!mapped) throw new Error("Unexpected response from reward creation endpoint.");
  return mapped;
}

export async function updateReward(id: string, payload: RewardPayload): Promise<RewardItem> {
  const body = buildRewardPayload(payload);
  const res = await http.patch<{ reward?: unknown; data?: { reward?: unknown } }>(
    API_ENDPOINTS.rewards.update(id),
    body,
  );
  const raw = res?.reward ?? res?.data?.reward ?? res;
  const mapped = mapRewardFromApi(raw);
  if (!mapped) throw new Error("Unexpected response from reward update endpoint.");
  return mapped;
}

export async function deleteReward(id: string): Promise<void> {
  await http.delete(API_ENDPOINTS.rewards.delete(id));
}

export async function buyReward(id: string): Promise<BuyRewardResult> {
  const res = await http.post<Partial<BuyRewardResult>>(API_ENDPOINTS.rewards.buy(id));
  return {
    redemption: res?.redemption,
    convertedCoins: Number(res?.convertedCoins ?? 0),
    pointsDeducted: Number(res?.pointsDeducted ?? 0),
    remainingPoints: Number(res?.remainingPoints ?? 0),
    remainingCoins: Number(res?.remainingCoins ?? 0),
  };
}

export function getClaims(): RewardClaim[] {
  return readLocalClaims().sort(
    (a, b) => new Date(b.claimedAt).getTime() - new Date(a.claimedAt).getTime(),
  );
}

export async function claimReward({
  reward,
  employeeId,
  employeeName,
}: ClaimRewardInput): Promise<{ claim: RewardClaim; result: BuyRewardResult }> {
  const result = await buyReward(reward.id);
  const claim: RewardClaim = {
    id: `clm_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    rewardId: reward.id,
    rewardTitle: reward.title,
    coinsSpent: reward.coinCost,
    pointsEquivalent: result.pointsDeducted || coinsToPoints(reward.coinCost),
    employeeId,
    employeeName: employeeName || "Employee",
    status: "claimed",
    claimedAt: new Date().toISOString(),
  };
  writeLocalClaims([claim, ...readLocalClaims()]);
  return { claim, result };
}

export const rewardsService = {
  getRewards,
  getRewardById,
  createReward,
  updateReward,
  deleteReward,
  buyReward,
  getClaims,
  claimReward,
};
