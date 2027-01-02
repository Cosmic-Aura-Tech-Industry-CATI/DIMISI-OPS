/**
 * React Query hook wrapping the real `/api/v1/rewards` API service.
 * Converts real employee points to spendable Coins using 5 Points = 1 Coin.
 */

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { queryKeys } from "@/api/client/query-keys";
import {
  REWARDS_UPDATED_EVENT,
  REWARD_CLAIMS_STORAGE_KEY,
  rewardsService,
  type RewardQueryFilters,
} from "../services/rewards.service";
import {
  POINTS_PER_COIN,
  pointsToCoins,
  type BuyRewardResult,
  type ClaimRewardInput,
  type RewardClaim,
  type RewardItem,
  type RewardPayload,
} from "../types";

export interface UseRewardsOptions {
  /** Current employee identifier for filtering local claim history. */
  employeeId?: string;
  /** Canonical base points from Leaderboard / Employee Points SSoT. */
  basePoints?: number;
  filters?: RewardQueryFilters;
}

export function useRewards(options: UseRewardsOptions = {}) {
  const { employeeId = "", basePoints = 0, filters } = options;
  const queryClient = useQueryClient();
  const [claims, setClaims] = useState<RewardClaim[]>(() => rewardsService.getClaims());

  const rewardsQuery = useQuery<RewardItem[], Error>({
    queryKey: queryKeys.rewards.list(filters as Record<string, unknown> | undefined),
    queryFn: () => rewardsService.getRewards(filters),
    staleTime: 60_000,
    retry: 1,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const syncClaims = () => setClaims(rewardsService.getClaims());
    const onStorage = (e: StorageEvent) => {
      if (e.key === REWARD_CLAIMS_STORAGE_KEY || e.key === null) syncClaims();
    };
    window.addEventListener(REWARDS_UPDATED_EVENT, syncClaims);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(REWARDS_UPDATED_EVENT, syncClaims);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const rewards = useMemo(() => rewardsQuery.data ?? [], [rewardsQuery.data]);

  const myClaims = useMemo(() => {
    if (!employeeId) return [];
    return claims.filter((c) => c.employeeId === employeeId);
  }, [claims, employeeId]);

  const claimedRewardIds = useMemo(
    () => new Set(myClaims.map((c) => c.rewardId)),
    [myClaims],
  );

  const spentCoins = useMemo(
    () =>
      myClaims.reduce(
        (sum, c) => sum + (Number.isFinite(c.coinsSpent) ? c.coinsSpent : 0),
        0,
      ),
    [myClaims],
  );

  const spentPoints = useMemo(
    () =>
      myClaims.reduce(
        (sum, c) =>
          sum + (Number.isFinite(c.pointsEquivalent) ? c.pointsEquivalent : 0),
        0,
      ),
    [myClaims],
  );

  const totalRedeemedCoins = useMemo(
    () =>
      claims.reduce(
        (sum, c) => sum + (Number.isFinite(c.coinsSpent) ? c.coinsSpent : 0),
        0,
      ),
    [claims],
  );

  const totalRedeemedPoints = useMemo(
    () =>
      claims.reduce(
        (sum, c) =>
          sum + (Number.isFinite(c.pointsEquivalent) ? c.pointsEquivalent : 0),
        0,
      ),
    [claims],
  );

  const normalizedBasePoints = Number.isFinite(basePoints) ? Math.max(0, basePoints) : 0;
  const remainingPoints = Math.max(0, normalizedBasePoints - spentPoints);
  const availableCoins = pointsToCoins(remainingPoints);
  const leftoverPoints = remainingPoints % POINTS_PER_COIN;

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: queryKeys.rewards.all });

  const createReward = useMutation<RewardItem, Error, RewardPayload>({
    mutationFn: (payload) => rewardsService.createReward(payload),
    onSuccess: invalidate,
  });

  const updateReward = useMutation<
    RewardItem,
    Error,
    { id: string; payload: RewardPayload }
  >({
    mutationFn: ({ id, payload }) => rewardsService.updateReward(id, payload),
    onSuccess: invalidate,
  });

  const deleteReward = useMutation<void, Error, string>({
    mutationFn: (id) => rewardsService.deleteReward(id),
    onSuccess: invalidate,
  });

  const claimReward = useMutation<
    { claim: RewardClaim; result: BuyRewardResult },
    Error,
    ClaimRewardInput
  >({
    mutationFn: (input) => rewardsService.claimReward(input),
    onSuccess: () => {
      setClaims(rewardsService.getClaims());
      void invalidate();
      void queryClient.invalidateQueries({ queryKey: queryKeys.leaderboard.all });
    },
  });

  return {
    rewards,
    claims,
    myClaims,
    claimedRewardIds,
    basePoints: normalizedBasePoints,
    spentPoints,
    spentCoins,
    remainingPoints,
    availableCoins,
    leftoverPoints,
    totalRedeemedCoins,
    totalRedeemedPoints,
    isLoading: rewardsQuery.isLoading,
    isError: rewardsQuery.isError,
    error: rewardsQuery.error,
    refetch: rewardsQuery.refetch,
    createReward,
    updateReward,
    deleteReward,
    claimReward,
  };
}
