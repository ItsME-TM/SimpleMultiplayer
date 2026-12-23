# 🎲 Simple Multiplayer

Free, real-time 2-player games with friends. Play as a guest (pick a name, create a room, share the link),
or sign in to win 🪙 coins and spend them on characters and funny in-game emotes, climb the 🏆 leaderboards,
collect a daily reward and invite 👥 friends straight into your room.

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
4. **Turn on login (optional, guests can always play):** *Authentication → Sign In / Providers* → keep **Email**
   on (turn off *Confirm email* for instant sign-up, or leave it on for a confirmation email). Google login is
   turned off in the code for now; to bring it back, un-comment it (see `signInWithGoogle` in `src/lib/client/auth.ts`), enable
   **Google** and paste a Google OAuth client id/secret. Then *Authentication → URL Configuration*: set *Site URL* to
   your site and add `http://localhost:3000/account` and `https://YOUR-SITE/account` to *Redirect URLs*.
5. `npm install` then `npm run dev` and open http://localhost:3000.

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
- **Accounts & coins (optional):** Supabase Auth. When a signed-in player creates/joins a room, the browser sends
  its access token; the server checks it and links the seat to the user (`room_private.player_users`). When a move
  ends a game, `save_room_update()` pays the winner (+10, draw +3 each) in the same transaction, capped at 200 coins
  per day. No coins when both seats are the same account, and none for the one-phone party games.
- **Rankings:** when a game ends and every seat is a different signed-in account, `save_room_state()` also calls
  `apply_game_rating()` (Elo, start 1000, K=32) in the same transaction. `GET /api/leaderboard?game=chess` shows the
  top 50 per game, or overall wins with no `game`.
- **Daily reward:** `POST /api/daily` calls `claim_daily_reward()`: one claim per UTC day, a 7-day streak of growing
  rewards (`DAILY_REWARDS` in `src/lib/store/catalog.ts`); missing a day starts the streak again.
- **Friends:** every account has a friend code. `/api/friends` adds friends by code or from a room seat, and
  accepts, declines or removes them. `POST /api/rooms/:code/invite` writes to `room_invites`, which only the invited
  friend can read (RLS) and which reaches them via Realtime as a "Join" pop-up. "Rematch" restarts a finished game.
  On the friends page, "Play" opens a lobby room and invites that friend in one tap.
- **Friend chat:** `/api/friends/:id/messages` sends and lists private messages between friends (`friend_messages`).
  Browsers can read only their own chats (RLS) and get new ones live via Realtime; unfriending deletes the pair's chat.
- **Installable app (PWA):** `src/app/manifest.ts`, icons in `public/icons` and a small service worker (`public/sw.js`)
  that only shows `public/offline.html` when a page can't load. Chrome on Android offers "Install app"; it opens
  with no address bar.
- **Store & emotes:** prices live in `src/lib/store/catalog.ts`; `POST /api/store/buy` spends coins via the
  `buy_item()` SQL function. Emotes go through `POST /api/rooms/:code/emote` (checks the seat, ownership and a
  1.5s cooldown), are stored in `room_emotes`, and reach the opponent via Realtime.
- **Cleanup:** rooms untouched for 24 hours are deleted when a new room is created.
- **New on Steam:** the 🎮 button next to the logo opens `/new-games`, a list of popular games released on Steam in
  the last 30 days, with a red badge counting games that are new since your last look. A daily GitHub
  Action (`.github/workflows/steam-releases.yml`, script `scripts/steam-releases-job.ts`) reads Steam's "popular new
  releases" search page (backup: Steam's New Releases list) and sends the games to the database function
  `save_steam_releases`, which saves each game once in `steam_releases` and deletes games released more than 30 days
  ago. No cron endpoint or pg_cron: a trigger on `steam_releases` also deletes old rows on every write.

## Project layout

| Path | What |
| --- | --- |
| `supabase/schema.sql` | Tables, RLS, save function, realtime publication |
| `src/lib/games/` | Pure game engines + catalog + status text |
| `src/lib/server/` | Room service (business logic), Supabase admin client, route helpers |
| `src/app/api/rooms/` | Thin API routes: create / join / move / rematch / private / emote / resign / claim / leave |
| `supabase/migrations/` | Changes for an existing database, run in date order |
| `src/app/api/me`, `src/app/api/store/` | Account (coins, avatar, name) and store purchases |
| `src/app/api/leaderboard`, `src/app/api/daily`, `src/app/api/friends` | Rankings, daily reward, friends |
| `src/lib/store/` | Store catalog (avatars, emotes, prices) |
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

**Updating an existing database:** run any new file in `supabase/migrations/` in the SQL Editor *before* deploying
the code that needs it (each file can be run more than once safely).

**Phone notifications (optional):** run `npx web-push generate-vapid-keys` once and add the two keys to Vercel as
`NEXT_PUBLIC_VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` (plus `VAPID_SUBJECT`, a `mailto:` or `https://` contact, if you
like), then redeploy. Players turn notifications on in *Account*. They get one when a friend invites them to a room,
sends a chat message, asks to be friends or accepts their request. On iPhone they only work in the app opened from the
Home Screen icon (Share → Add to Home Screen).

**New on Steam (optional):** run [`supabase/migrations/20261220_steam_releases.sql`](supabase/migrations/20261220_steam_releases.sql)
in the SQL Editor, then add two GitHub repository secrets, `SUPABASE_URL` and `SUPABASE_SECRET_KEY` (Settings → Secrets
and variables → Actions). The workflow *New on Steam update* runs every day at 00:30 UTC; its *Run workflow* button fills
the list straight away. `npm run job:steam -- --dry-run` shows what it would save without touching the database.
