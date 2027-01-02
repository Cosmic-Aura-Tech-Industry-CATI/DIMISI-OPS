export const POINTS_PER_COIN = 5;

export const pointsToCoins = (points: number): number =>
  Math.floor(Math.max(0, Number.isFinite(points) ? points : 0) / POINTS_PER_COIN);

export const coinsToPoints = (coins: number): number =>
  Math.max(0, Number.isFinite(coins) ? coins : 0) * POINTS_PER_COIN;

export interface RewardCreator {
  id?: string;
  name: string;
  role?: string;
}

export interface RewardItem {
  id: string;
  title: string;
  description?: string;
  imageUrl?: string;
  link?: string;
  coinCost: number;
  isActive: boolean;
  createdBy: RewardCreator;
  createdAt: string;
  updatedAt?: string;
}

export interface RewardClaim {
  id: string;
  rewardId: string;
  rewardTitle: string;
  coinsSpent: number;
  pointsEquivalent: number;
  employeeId: string;
  employeeName: string;
  status: "claimed";
  claimedAt: string;
}

export interface RewardPayload {
  title: string;
  description?: string;
  imageUrl?: string;
  link?: string;
  coinCost: number;
  isActive?: boolean;
  createdBy?: RewardCreator;
}

export interface ClaimRewardInput {
  reward: RewardItem;
  employeeId: string;
  employeeName: string;
  availableCoins: number;
}

export interface BuyRewardResult {
  redemption?: unknown;
  convertedCoins: number;
  pointsDeducted: number;
  remainingPoints: number;
  remainingCoins: number;
}
