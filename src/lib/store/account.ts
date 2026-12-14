/** The show-off cosmetics a player wears (store item ids). Missing = none. */
export interface PlayerLook {
  frame?: string;
  nameFx?: string;
  badge?: string;
}

/** Where the player is in their daily login streak. */
export interface DailyRewardState {
  /** Days in a row the reward was claimed, counting today if it was claimed. 0 when the streak broke. */
  streak: number;
  /** True when today's reward is still waiting. */
  canClaim: boolean;
  /** Coins the next claim pays (today's when canClaim, otherwise tomorrow's). */
  nextReward: number;
}

/** What /api/me returns for a signed-in player. */
export interface Account extends PlayerLook {
  coins: number;
  avatar: string;
  ownedItemIds: string[];
  /** Name on leaderboards and in friends lists. null until they play a room or set one. */
  displayName: string | null;
  /** Short code other players type to add them as a friend. */
  friendCode: string;
  daily: DailyRewardState;
}

/** Another player as the leaderboard and friends list show them. */
export interface PublicPlayer extends PlayerLook {
  /** Opaque id for friend actions. */
  id: string;
  name: string;
  avatar: string;
}
