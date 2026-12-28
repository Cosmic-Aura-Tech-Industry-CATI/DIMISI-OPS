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
  pointsCost: number;
  isActive: boolean;
  createdBy: RewardCreator;
  createdAt: string;
  updatedAt?: string;
}

export interface RewardClaim {
  id: string;
  rewardId: string;
  rewardTitle: string;
  pointsSpent: number;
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
  pointsCost: number;
  isActive?: boolean;
  createdBy?: RewardCreator;
}

export interface ClaimRewardInput {
  reward: RewardItem;
  employeeId: string;
  employeeName: string;
  availablePoints: number;
}
