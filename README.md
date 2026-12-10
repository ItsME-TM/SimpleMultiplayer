# 🎲 Simple Multiplayer

Free, real-time 2-player games with friends. No sign-up: pick a name, create a room, share the link.

**Games:** Tic-Tac-Toe · Connect Four · Rock Paper Scissors (secret picks, first to 3) · Dots & Boxes ·
Five in a Row · Last Stick · Number Duel (hidden numbers) · Memory Match · Hidden Fleet (hidden ships) ·
Reversi · Checkers · Mancala · Ultimate Tic-Tac-Toe · Hex · Nine Men's Morris · Isolation · Domineering ·
Fox & Hounds · Chomp · Pig · Snakes & Ladders · Twenty-One Duel · Gem Hunt · Tug of War · Prize Bid ·
Color Flood · Sum to Fifteen · Corner Race · Word Race · Bluff Dice (hidden dice)

**One-phone party games:** Word Imposter (3-20 players) · Charades Rush (2-4 teams)

**Stack:** Next.js 16 (App Router, TypeScript, Tailwind v4) + Supabase (Postgres + Realtime). Both have free tiers.

## Setup (≈5 minutes)

1. **Create a Supabase project** at https://supabase.com (free plan is fine).
2. **Create the tables:** Supabase dashboard → *SQL Editor* → *New query* → paste all of
   [`supabase/schema.sql`](supabase/schema.sql) → *Run*.
3. **Add your keys:** copy `.env.example` to `.env.local` and fill in the 3 values from
   *Project Settings → API Keys* (URL, publishable/anon key, secret/service_role key).
4. `npm install` then `npm run dev` and open http://localhost:3000.

To test multiplayer alone, open the room link in a second browser or a private window
(each browser profile is a different player).

## How it works

```
Browser ──POST /api/rooms/...──▶ Next.js route ─▶ roomService ─▶ game engine (validates move)
   ▲                                                    │
   │                                                    ▼ secret key
   └──── Supabase Realtime (rooms row changes) ◀── Supabase Postgres
```

- **Server-authoritative:** browsers can only *read* the `rooms` table (RLS). Every move goes through a
  Next.js API route which validates it with the pure TypeScript game engine and saves it with the secret key.
- **No accounts:** each browser makes a random player id + secret token (localStorage). The server stores only
  a SHA-256 hash of the token and checks it on every move, so nobody can play for you.
- **Hidden info:** Rock-Paper-Scissors picks, Number Duel numbers, the Memory Match layout and Hidden Fleet ships live
  in the private `room_private` table. A player's own secrets (their number, their ships) come from
  `POST /api/rooms/:code/private`, which checks their token and returns only their part (`getPrivateView`).
- **No race conditions:** saves go through `save_room_update()`, which checks a `version` number and updates
  public + private data in one transaction; conflicting requests are retried.
- **Cleanup:** rooms untouched for 24 hours are deleted when a new room is created.

## Project layout

| Path | What |
| --- | --- |
| `supabase/schema.sql` | Tables, RLS, save function, realtime publication |
| `src/lib/games/` | Pure game engines + catalog + status text |
| `src/lib/server/` | Room service (business logic), Supabase admin client, route helpers |
| `src/app/api/rooms/` | Thin API routes: create / join / move / rematch / private |
| `src/lib/client/`, `src/hooks/` | Browser API client, player identity, live room hook |
| `src/components/` | Home page, room view, game boards, UI primitives |

## Adding a game

1. Write an engine in `src/lib/games/yourGame.ts` implementing `GameEngine` (see `ticTacToe.ts`).
2. Add its display info to `src/lib/games/catalog.ts`, its engine to `src/lib/games/engines.ts` (server-only), and its type to `GameType`.
3. Add a board component in `src/components/games/` and an entry in the `BOARDS` map in `GameBoard.tsx` (each board is lazy-loaded).
4. Add the type to the `game_type` CHECK in `supabase/schema.sql`.
5. If players need to see their own secret data, add `getPrivateView` to the engine and set `hasPrivateView` in the catalog.

## Deploy for free

Push to GitHub → import in Vercel → add the same 3 environment variables → deploy.
