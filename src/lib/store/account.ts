/** The show-off cosmetics a player wears (store item ids). Missing = none. */
export interface PlayerLook {
  frame?: string;
  nameFx?: string;
  badge?: string;
}

/** What /api/me returns for a signed-in player. */
export interface Account extends PlayerLook {
  coins: number;
  avatar: string;
  ownedItemIds: string[];
}
