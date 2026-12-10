/** What /api/me returns for a signed-in player. */
export interface Account {
  coins: number;
  avatar: string;
  ownedItemIds: string[];
}
