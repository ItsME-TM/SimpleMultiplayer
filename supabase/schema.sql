-- =====================================================================
-- Simple Multiplayer - database schema
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> Run.
-- It is safe to run again: it drops and recreates the game ROOM tables
-- (rooms are temporary anyway) but KEEPS player accounts, coins and items.
-- Old rooms clean themselves up: see cleanup_old_rooms (hourly pg_cron job).
-- =====================================================================

DROP FUNCTION IF EXISTS public.save_room_update(UUID, INTEGER, TEXT, JSONB, JSONB, JSONB, JSONB);
DROP FUNCTION IF EXISTS public.save_room_update(UUID, INTEGER, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB);
DROP FUNCTION IF EXISTS public.save_room_state(UUID, INTEGER, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB);
DROP TABLE IF EXISTS public.room_emotes;
DROP TABLE IF EXISTS public.room_private;
DROP TABLE IF EXISTS public.rooms;

-- ---------------------------------------------------------------------
-- Player accounts (NOT dropped on re-run).
--   profiles    : one row per signed-in user (Supabase Auth), with coins
--                 and what they wear: avatar, plus an optional animated
--                 frame, name effect and badge (store item ids; NULL = none).
--   owned_items : avatars, emotes and cosmetics a user bought in the store.
--   coin_events : every coin change, for history and the daily cap.
-- Browsers may read only their OWN rows; every write goes through the
-- Next.js server (secret key), so coins cannot be edited from devtools.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id          UUID        PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    coins       INTEGER     NOT NULL DEFAULT 50 CHECK (coins >= 0),
    avatar      TEXT        NOT NULL DEFAULT 'smiley',
    frame       TEXT,
    name_fx     TEXT,
    badge       TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.owned_items (
    user_id    UUID        NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    item_id    TEXT        NOT NULL,
    bought_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, item_id)
);

CREATE TABLE IF NOT EXISTS public.coin_events (
    id          BIGSERIAL   PRIMARY KEY,
    user_id     UUID        NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    delta       INTEGER     NOT NULL,
    reason      TEXT        NOT NULL,
    room_code   TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS coin_events_user_time_idx ON public.coin_events (user_id, created_at);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.owned_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.coin_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own profile" ON public.profiles;
CREATE POLICY "Users read own profile"
    ON public.profiles FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = id);

DROP POLICY IF EXISTS "Users read own items" ON public.owned_items;
CREATE POLICY "Users read own items"
    ON public.owned_items FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users read own coin history" ON public.coin_events;
CREATE POLICY "Users read own coin history"
    ON public.coin_events FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = user_id);

-- ---------------------------------------------------------------------
-- award_game_coins
-- Purpose : Give coins for finished games, at most 200 per user per
--           24 hours so wins can't be farmed endlessly.
-- Params  : p_awards    -> [{ "user_id": uuid, "amount": int, "reason": "win"|"draw" }]
--           p_room_code -> room the coins came from (history only)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.award_game_coins(p_awards JSONB, p_room_code TEXT)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    daily_cap    CONSTANT INTEGER := 200;
    award        JSONB;
    award_user   UUID;
    award_amount INTEGER;
    earned_today INTEGER;
BEGIN
    FOR award IN SELECT * FROM jsonb_array_elements(COALESCE(p_awards, '[]'::JSONB)) LOOP
        award_user := (award ->> 'user_id')::UUID;
        award_amount := (award ->> 'amount')::INTEGER;

        SELECT COALESCE(SUM(delta), 0) INTO earned_today
        FROM coin_events
        WHERE user_id = award_user
          AND reason IN ('win', 'draw')
          AND created_at > NOW() - INTERVAL '1 day';

        award_amount := LEAST(award_amount, GREATEST(daily_cap - earned_today, 0));
        IF award_amount > 0 THEN
            UPDATE profiles SET coins = coins + award_amount WHERE id = award_user;
            IF FOUND THEN
                INSERT INTO coin_events (user_id, delta, reason, room_code)
                VALUES (award_user, award_amount, award ->> 'reason', p_room_code);
            END IF;
        END IF;
    END LOOP;
END;
$$;

-- ---------------------------------------------------------------------
-- buy_item
-- Purpose : Spend coins on a store item in ONE transaction.
-- Params  : p_user_id, p_item_id, p_price (the server passes the price
--           from its own catalog, never the browser's).
-- Output  : the user's coins after buying. Raises 'already_owned' or
--           'not_enough_coins'.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.buy_item(p_user_id UUID, p_item_id TEXT, p_price INTEGER)
RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    coins_left INTEGER;
BEGIN
    IF EXISTS (SELECT 1 FROM owned_items WHERE user_id = p_user_id AND item_id = p_item_id) THEN
        RAISE EXCEPTION 'already_owned';
    END IF;

    UPDATE profiles
    SET coins = coins - p_price
    WHERE id = p_user_id AND coins >= p_price
    RETURNING coins INTO coins_left;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'not_enough_coins';
    END IF;

    INSERT INTO owned_items (user_id, item_id) VALUES (p_user_id, p_item_id);
    INSERT INTO coin_events (user_id, delta, reason) VALUES (p_user_id, -p_price, 'buy:' || p_item_id);
    RETURN coins_left;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.award_game_coins(JSONB, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_game_coins(JSONB, TEXT) TO service_role;
REVOKE EXECUTE ON FUNCTION public.buy_item(UUID, TEXT, INTEGER) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.buy_item(UUID, TEXT, INTEGER) TO service_role;

-- ---------------------------------------------------------------------
-- rooms: public game state. Everyone can read it, nobody but the
-- Next.js server (secret key) can write it.
-- ---------------------------------------------------------------------
CREATE TABLE public.rooms (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    code        TEXT        NOT NULL UNIQUE,
    -- NULL only in a fresh lobby where no game was picked yet.
    game_type   TEXT
                CHECK (game_type IN (
                    'tic-tac-toe', 'connect-four', 'rock-paper-scissors',
                    'dots-and-boxes', 'five-in-a-row', 'last-stick',
                    'number-duel', 'memory-match', 'hidden-fleet',
                    'reversi', 'checkers', 'mancala',
                    'ultimate-tic-tac-toe', 'hex', 'nine-mens-morris',
                    'isolation', 'domineering', 'fox-and-hounds',
                    'chomp', 'pig', 'snakes-and-ladders',
                    'twenty-one', 'gem-hunt', 'tug-of-war',
                    'prize-bid', 'color-flood', 'sum-to-fifteen',
                    'corner-race', 'word-race', 'bluff-dice',
                    'land-grab', 'party-line', 'bomb-count',
                    'unique-pick', 'card-chain', 'chess',
                    'yacht-dice', 'crazy-eights', 'hearts',
                    'mafia', 'i-doubt-it', 'go-fish'
                )),
    status      TEXT        NOT NULL DEFAULT 'waiting'
                CHECK (status IN ('lobby', 'waiting', 'playing', 'finished')),
    -- members: everyone in the room (up to 8). players: seats of the current game, in order.
    members     JSONB       NOT NULL DEFAULT '[]'::JSONB,
    players     JSONB       NOT NULL DEFAULT '[]'::JSONB,
    state       JSONB       NOT NULL DEFAULT '{}'::JSONB,
    version     INTEGER     NOT NULL DEFAULT 0,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX rooms_updated_at_idx ON public.rooms (updated_at);

-- ---------------------------------------------------------------------
-- room_private: data players must never see
--   player_tokens : { "<playerId>": "<sha256 of player token>" }
--   player_users  : { "<playerId>": "<auth user id>" } for signed-in players
--   secret        : hidden game data (e.g. rock-paper-scissors picks,
--                   number-duel numbers, memory-match layout, hidden-fleet ships)
-- ---------------------------------------------------------------------
CREATE TABLE public.room_private (
    room_id        UUID  PRIMARY KEY REFERENCES public.rooms (id) ON DELETE CASCADE,
    player_tokens  JSONB NOT NULL DEFAULT '{}'::JSONB,
    player_users   JSONB NOT NULL DEFAULT '{}'::JSONB,
    secret         JSONB NOT NULL DEFAULT '{}'::JSONB
);

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
ALTER TABLE public.rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_private ENABLE ROW LEVEL SECURITY;

-- Browsers may only read rooms. No insert/update/delete policies exist,
-- so those are blocked for the publishable (anon) key.
CREATE POLICY "Anyone can read rooms"
    ON public.rooms
    FOR SELECT
    TO anon, authenticated
    USING (TRUE);

-- room_private has no policies at all: only the server's secret key can use it.

-- ---------------------------------------------------------------------
-- room_emotes: emotes sent mid-game. The server checks the sender owns
-- the emote before inserting; browsers only read (via Realtime).
-- ---------------------------------------------------------------------
CREATE TABLE public.room_emotes (
    id          BIGSERIAL   PRIMARY KEY,
    room_id     UUID        NOT NULL REFERENCES public.rooms (id) ON DELETE CASCADE,
    -- The sender's position among the room's members.
    seat        SMALLINT    NOT NULL CHECK (seat BETWEEN 0 AND 7),
    emote_id    TEXT        NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX room_emotes_room_idx ON public.room_emotes (room_id, created_at);

ALTER TABLE public.room_emotes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can read emotes"
    ON public.room_emotes
    FOR SELECT
    TO anon, authenticated
    USING (TRUE);

-- ---------------------------------------------------------------------
-- Table privileges
-- Newer Supabase projects no longer grant API roles access to tables
-- created in the SQL Editor, so grant exactly what the app needs.
-- RLS above still decides which rows anon can actually see.
-- ---------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
REVOKE ALL ON public.rooms, public.room_private, public.room_emotes,
    public.profiles, public.owned_items, public.coin_events FROM anon, authenticated;
GRANT SELECT ON public.rooms, public.room_emotes TO anon, authenticated;
-- Signed-in users read only their own rows (RLS above).
GRANT SELECT ON public.profiles, public.owned_items, public.coin_events TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rooms, public.room_private, public.room_emotes,
    public.profiles, public.owned_items, public.coin_events TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.room_emotes_id_seq, public.coin_events_id_seq TO service_role;

-- ---------------------------------------------------------------------
-- save_room_state
-- Purpose : Save a room's public and private data in ONE transaction,
--           only if nobody else saved it first (optimistic locking).
-- Params  : p_room_id, p_expected_version (version the caller read),
--           p_status, p_game_type, p_members, p_players, p_state -> new public values
--           p_player_tokens, p_player_users, p_secret -> new private values
--           p_awards -> coins to give (see award_game_coins), saved in the
--                       same transaction so a finished game pays out once.
-- Output  : the updated rooms row, or no rows when the version changed
--           (the caller then reloads and retries).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_room_state(
    p_room_id          UUID,
    p_expected_version INTEGER,
    p_status           TEXT,
    p_game_type        TEXT,
    p_members          JSONB,
    p_players          JSONB,
    p_state            JSONB,
    p_player_tokens    JSONB,
    p_player_users     JSONB,
    p_secret           JSONB,
    p_awards           JSONB
)
RETURNS SETOF public.rooms
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    updated_room public.rooms;
BEGIN
    UPDATE public.rooms
    SET
        status     = p_status,
        game_type  = p_game_type,
        members    = p_members,
        players    = p_players,
        state      = p_state,
        version    = version + 1,
        updated_at = NOW()
    WHERE id = p_room_id
      AND version = p_expected_version
    RETURNING * INTO updated_room;

    IF NOT FOUND THEN
        RETURN;
    END IF;

    UPDATE public.room_private
    SET
        player_tokens = p_player_tokens,
        player_users  = p_player_users,
        secret        = p_secret
    WHERE room_id = p_room_id;

    IF p_awards IS NOT NULL AND jsonb_array_length(p_awards) > 0 THEN
        PERFORM award_game_coins(p_awards, updated_room.code);
    END IF;

    RETURN NEXT updated_room;
END;
$$;

-- Only the server (secret key = service_role) may call it.
REVOKE EXECUTE ON FUNCTION public.save_room_state(UUID, INTEGER, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_room_state(UUID, INTEGER, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB)
    TO service_role;

-- ---------------------------------------------------------------------
-- cleanup_old_rooms
-- Purpose : Rooms are temporary, so delete ones nobody has touched for a
--           day (their room_private and room_emotes rows go with them via
--           ON DELETE CASCADE), and emotes older than an hour (they are
--           only shown live for a few seconds).
--           Never touches accounts, coins, coin history or bought items.
-- Runs    : every hour via pg_cron (job 'cleanup-old-rooms').
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cleanup_old_rooms()
RETURNS VOID
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    DELETE FROM public.rooms WHERE updated_at < NOW() - INTERVAL '24 hours';
    DELETE FROM public.room_emotes WHERE created_at < NOW() - INTERVAL '1 hour';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cleanup_old_rooms() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_old_rooms() TO service_role;

CREATE EXTENSION IF NOT EXISTS pg_cron;
-- Scheduling with the same job name again replaces the old schedule, so re-runs are safe.
SELECT cron.schedule('cleanup-old-rooms', '17 * * * *', 'SELECT public.cleanup_old_rooms()');

-- ---------------------------------------------------------------------
-- Realtime: broadcast row changes of rooms to subscribed browsers.
-- ---------------------------------------------------------------------
ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms, public.room_emotes;
