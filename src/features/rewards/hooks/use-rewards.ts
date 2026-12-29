/**
 * React Query hook wrapping the Rewards localStorage service.
 * Converts real employee points to spendable Coins using 5 Points = 1 Coin.
 */

import { useEffect, useMemo } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  REWARDS_STORAGE_KEY,
  REWARDS_UPDATED_EVENT,
  REWARD_CLAIMS_STORAGE_KEY,
  rewardsService,
} from "../services/rewards.service";
import {
  POINTS_PER_COIN,
  pointsToCoins,
  type ClaimRewardInput,
  type RewardClaim,
  type RewardItem,
  type RewardPayload,
} from "../types";

export const rewardQueryKeys = {
  all: ["rewards"] as const,
  catalog: ["rewards", "catalog"] as const,
  claims: ["rewards", "claims"] as const,
};

export interface UseRewardsOptions {
  /** Current employee identifier for computing spent/available coins. */
  employeeId?: string;
  /** Canonical base points from Leaderboard / Employee Points SSoT. */
  basePoints?: number;
}

export function useRewards(options: UseRewardsOptions = {}) {
  const { employeeId = "", basePoints = 0 } = options;
  const queryClient = useQueryClient();

  const rewardsQuery = useQuery<RewardItem[]>({
    queryKey: rewardQueryKeys.catalog,
    queryFn: () => rewardsService.getRewards(),
    staleTime: Infinity,
  });

  const claimsQuery = useQuery<RewardClaim[]>({
    queryKey: rewardQueryKeys.claims,
    queryFn: () => rewardsService.getClaims(),
    staleTime: Infinity,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;

    const refresh = () => {
      void queryClient.invalidateQueries({ queryKey: rewardQueryKeys.all });
    };

    const onStorage = (e: StorageEvent) => {
      if (
        e.key === REWARDS_STORAGE_KEY ||
        e.key === REWARD_CLAIMS_STORAGE_KEY ||
        e.key === null
      ) {
        refresh();
      }
    };

    window.addEventListener(REWARDS_UPDATED_EVENT, refresh);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(REWARDS_UPDATED_EVENT, refresh);
      window.removeEventListener("storage", onStorage);
    };
  }, [queryClient]);

  const rewards = useMemo(() => rewardsQuery.data ?? [], [rewardsQuery.data]);
  const claims = useMemo(() => claimsQuery.data ?? [], [claimsQuery.data]);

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

  const createReward = useMutation<RewardItem, Error, RewardPayload>({
    mutationFn: (payload) => Promise.resolve(rewardsService.createReward(payload)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: rewardQueryKeys.all });
    },
  });

  const updateReward = useMutation<
    RewardItem,
    Error,
    { id: string; payload: RewardPayload }
  >({
    mutationFn: ({ id, payload }) =>
      Promise.resolve(rewardsService.updateReward(id, payload)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: rewardQueryKeys.all });
    },
  });

  const deleteReward = useMutation<void, Error, string>({
    mutationFn: (id) => {
      rewardsService.deleteReward(id);
      return Promise.resolve();
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: rewardQueryKeys.all });
    },
  });

  const claimReward = useMutation<RewardClaim, Error, ClaimRewardInput>({
    mutationFn: (input) => Promise.resolve(rewardsService.claimReward(input)),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: rewardQueryKeys.all });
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
    isLoading: rewardsQuery.isLoading || claimsQuery.isLoading,
    createReward,
    updateReward,
    deleteReward,
    claimReward,
  };
}
