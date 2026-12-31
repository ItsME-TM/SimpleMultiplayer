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
DROP FUNCTION IF EXISTS public.save_room_state(UUID, INTEGER, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB);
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
--   player_ratings, friendships, room_invites : rankings and friends (below).
-- Browsers may read only their OWN rows; every write goes through the
-- Next.js server (secret key), so coins cannot be edited from devtools.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.new_friend_code()
RETURNS TEXT
LANGUAGE sql
VOLATILE
SET search_path = public
AS $$
    -- Same alphabet as room codes: no 0/O or 1/I, so codes are easy to read out.
    SELECT string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::INTEGER, 1), '')
    FROM generate_series(1, 8);
$$;

REVOKE EXECUTE ON FUNCTION public.new_friend_code() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.new_friend_code() TO service_role;

CREATE TABLE IF NOT EXISTS public.profiles (
    id          UUID        PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
    coins       INTEGER     NOT NULL DEFAULT 100 CHECK (coins >= 0),
    avatar      TEXT        NOT NULL DEFAULT 'smiley',
    frame       TEXT,
    name_fx     TEXT,
    badge       TEXT,
    -- Name on leaderboards and in friends lists (first room name, or set on the account page).
    display_name     TEXT CHECK (display_name IS NULL OR char_length(display_name) BETWEEN 1 AND 20),
    friend_code      TEXT        NOT NULL UNIQUE DEFAULT public.new_friend_code(),
    daily_streak     INTEGER     NOT NULL DEFAULT 0,
    last_daily_claim DATE,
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

        -- Lock the profile first, so two games ending at once can't both pass the cap.
        PERFORM 1 FROM profiles WHERE id = award_user FOR UPDATE;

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

-- =====================================================================
-- Rankings, daily rewards and friends (see migrations/20261214_rankings_daily_friends.sql)
-- =====================================================================
CREATE TABLE IF NOT EXISTS public.player_ratings (
    user_id     UUID        NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    game_type   TEXT        NOT NULL,
    rating      INTEGER     NOT NULL DEFAULT 1000,
    games       INTEGER     NOT NULL DEFAULT 0,
    wins        INTEGER     NOT NULL DEFAULT 0,
    losses      INTEGER     NOT NULL DEFAULT 0,
    draws       INTEGER     NOT NULL DEFAULT 0,
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, game_type)
);

CREATE INDEX IF NOT EXISTS player_ratings_board_idx ON public.player_ratings (game_type, rating DESC);

ALTER TABLE public.player_ratings ENABLE ROW LEVEL SECURITY;
-- No policies: only the server reads and writes ratings (leaderboards come from /api/leaderboard).

-- ---------------------------------------------------------------------
-- apply_game_rating
-- Purpose : Update Elo ratings after a ranked game. Works for 2+ players:
--           each player is compared with every other one, and the change
--           is averaged, so a 6-player game moves ratings as much as a duel.
-- Params  : p_game_type -> the game played
--           p_places    -> [{ "user_id": uuid, "place": 1 }, ...]
--                          place 1 = winner(s); a draw gives everyone place 1.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.apply_game_rating(p_game_type TEXT, p_places JSONB)
RETURNS VOID
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    k_factor   CONSTANT NUMERIC := 32;
    min_rating CONSTANT INTEGER := 100;
BEGIN
    IF p_game_type IS NULL OR p_places IS NULL OR jsonb_array_length(p_places) < 2 THEN
        RETURN;
    END IF;

    INSERT INTO player_ratings (user_id, game_type)
    SELECT DISTINCT (entry ->> 'user_id')::UUID, p_game_type
    FROM jsonb_array_elements(p_places) AS entry
    WHERE EXISTS (SELECT 1 FROM profiles WHERE profiles.id = (entry ->> 'user_id')::UUID)
    ON CONFLICT (user_id, game_type) DO NOTHING;

    -- Lock in a fixed order so two games finishing together can't deadlock.
    PERFORM 1
    FROM player_ratings
    WHERE game_type = p_game_type
      AND user_id IN (SELECT (entry ->> 'user_id')::UUID FROM jsonb_array_elements(p_places) AS entry)
    ORDER BY user_id
    FOR UPDATE;

    WITH seats AS (
        SELECT (entry ->> 'user_id')::UUID AS user_id, (entry ->> 'place')::INTEGER AS place
        FROM jsonb_array_elements(p_places) AS entry
    ),
    current_ratings AS (
        SELECT seats.user_id, seats.place, player_ratings.rating
        FROM seats
        JOIN player_ratings ON player_ratings.user_id = seats.user_id AND player_ratings.game_type = p_game_type
    ),
    sizes AS (
        SELECT COUNT(*) AS seat_count, COUNT(DISTINCT place) AS place_count FROM current_ratings
    ),
    changes AS (
        SELECT
            me.user_id,
            me.place,
            ROUND(
                k_factor * SUM(
                    (CASE WHEN me.place < other.place THEN 1.0 WHEN me.place = other.place THEN 0.5 ELSE 0.0 END)
                    - 1.0 / (1.0 + POWER(10.0, (other.rating - me.rating) / 400.0))
                ) / (MAX(sizes.seat_count) - 1)
            )::INTEGER AS delta,
            MAX(sizes.place_count) = 1 AS is_draw
        FROM current_ratings AS me
        JOIN current_ratings AS other ON other.user_id <> me.user_id
        CROSS JOIN sizes
        GROUP BY me.user_id, me.place
    )
    UPDATE player_ratings
    SET
        rating     = GREATEST(player_ratings.rating + changes.delta, min_rating),
        games      = player_ratings.games + 1,
        wins       = player_ratings.wins + CASE WHEN NOT changes.is_draw AND changes.place = 1 THEN 1 ELSE 0 END,
        losses     = player_ratings.losses + CASE WHEN NOT changes.is_draw AND changes.place > 1 THEN 1 ELSE 0 END,
        draws      = player_ratings.draws + CASE WHEN changes.is_draw THEN 1 ELSE 0 END,
        updated_at = NOW()
    FROM changes
    WHERE player_ratings.user_id = changes.user_id
      AND player_ratings.game_type = p_game_type;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.apply_game_rating(TEXT, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.apply_game_rating(TEXT, JSONB) TO service_role;

-- ---------------------------------------------------------------------
-- leaderboard_rows / leaderboard_rank
-- Purpose : Top players for one game (by rating) or for all games
--           (p_game_type NULL: by total wins), with what they wear.
--           With p_user_id, only that player's line (for "your rank").
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.leaderboard_rows(p_game_type TEXT, p_limit INTEGER, p_user_id UUID DEFAULT NULL)
RETURNS TABLE (
    user_id      UUID,
    display_name TEXT,
    avatar       TEXT,
    frame        TEXT,
    name_fx      TEXT,
    badge        TEXT,
    rating       INTEGER,
    games        INTEGER,
    wins         INTEGER,
    losses       INTEGER,
    draws        INTEGER
)
LANGUAGE sql
STABLE
SET search_path = public
AS $$
    WITH totals AS (
        SELECT
            r.user_id,
            CASE WHEN p_game_type IS NULL THEN NULL ELSE MAX(r.rating) END AS rating,
            SUM(r.games)::INTEGER AS games,
            SUM(r.wins)::INTEGER AS wins,
            SUM(r.losses)::INTEGER AS losses,
            SUM(r.draws)::INTEGER AS draws
        FROM player_ratings AS r
        WHERE (p_game_type IS NULL OR r.game_type = p_game_type)
          AND (p_user_id IS NULL OR r.user_id = p_user_id)
        GROUP BY r.user_id
    )
    SELECT t.user_id, p.display_name, p.avatar, p.frame, p.name_fx, p.badge, t.rating, t.games, t.wins, t.losses, t.draws
    FROM totals AS t
    JOIN profiles AS p ON p.id = t.user_id
    WHERE t.games > 0
    ORDER BY COALESCE(t.rating, 0) DESC, t.wins DESC, t.games ASC, t.user_id
    LIMIT LEAST(GREATEST(COALESCE(p_limit, 50), 1), 100);
$$;

CREATE OR REPLACE FUNCTION public.leaderboard_rank(p_user_id UUID, p_game_type TEXT)
RETURNS INTEGER
LANGUAGE sql
STABLE
SET search_path = public
AS $$
    WITH totals AS (
        SELECT
            r.user_id,
            CASE WHEN p_game_type IS NULL THEN 0 ELSE MAX(r.rating) END AS rating,
            SUM(r.wins) AS wins,
            SUM(r.games) AS games
        FROM player_ratings AS r
        WHERE p_game_type IS NULL OR r.game_type = p_game_type
        GROUP BY r.user_id
        HAVING SUM(r.games) > 0
    ),
    me AS (SELECT * FROM totals WHERE user_id = p_user_id)
    SELECT CASE WHEN NOT EXISTS (SELECT 1 FROM me) THEN NULL ELSE (
        SELECT COUNT(*)::INTEGER + 1
        FROM totals, me
        WHERE totals.rating > me.rating
           OR (totals.rating = me.rating AND totals.wins > me.wins)
           OR (totals.rating = me.rating AND totals.wins = me.wins AND totals.games < me.games)
    ) END;
$$;

REVOKE EXECUTE ON FUNCTION public.leaderboard_rows(TEXT, INTEGER, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.leaderboard_rows(TEXT, INTEGER, UUID) TO service_role;
REVOKE EXECUTE ON FUNCTION public.leaderboard_rank(UUID, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.leaderboard_rank(UUID, TEXT) TO service_role;

-- ---------------------------------------------------------------------
-- claim_daily_reward
-- Purpose : Pay the daily login reward once per UTC day, in ONE transaction.
--           Claiming on consecutive days grows the streak; missing a day
--           starts it again at day 1.
-- Params  : p_user_id
--           p_rewards -> coins for streak day 1, 2, 3, ... (the server passes
--                        its own catalog, never the browser's). After the last
--                        day the list starts over.
-- Output  : coins after paying, the new streak, and the coins paid.
--           Raises 'already_claimed' when today's reward was taken.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.claim_daily_reward(p_user_id UUID, p_rewards INTEGER[])
RETURNS TABLE (coins_after INTEGER, streak_after INTEGER, reward INTEGER)
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    today        DATE := (NOW() AT TIME ZONE 'UTC')::DATE;
    reward_days  INTEGER := COALESCE(array_length(p_rewards, 1), 0);
    last_claim   DATE;
    old_streak   INTEGER;
    new_streak   INTEGER;
    amount       INTEGER;
    coins_now    INTEGER;
BEGIN
    IF reward_days = 0 THEN
        RAISE EXCEPTION 'no_rewards';
    END IF;

    SELECT last_daily_claim, daily_streak INTO last_claim, old_streak
    FROM profiles
    WHERE id = p_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'no_profile';
    END IF;
    IF last_claim = today THEN
        RAISE EXCEPTION 'already_claimed';
    END IF;

    new_streak := CASE WHEN last_claim = today - 1 THEN old_streak + 1 ELSE 1 END;
    amount := p_rewards[((new_streak - 1) % reward_days) + 1];
    IF amount IS NULL OR amount < 1 OR amount > 1000 THEN
        RAISE EXCEPTION 'bad_reward';
    END IF;

    UPDATE profiles
    SET coins = coins + amount, daily_streak = new_streak, last_daily_claim = today
    WHERE id = p_user_id
    RETURNING profiles.coins INTO coins_now;

    INSERT INTO coin_events (user_id, delta, reason) VALUES (p_user_id, amount, 'daily');

    RETURN QUERY SELECT coins_now, new_streak, amount;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.claim_daily_reward(UUID, INTEGER[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_daily_reward(UUID, INTEGER[]) TO service_role;

-- ---------------------------------------------------------------------
-- Friends
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.friendships (
    requester_id UUID        NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    addressee_id UUID        NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    status       TEXT        NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    responded_at TIMESTAMPTZ,
    PRIMARY KEY (requester_id, addressee_id),
    CHECK (requester_id <> addressee_id)
);

-- One row per pair, whoever asked first.
CREATE UNIQUE INDEX IF NOT EXISTS friendships_pair_idx
    ON public.friendships (LEAST(requester_id, addressee_id), GREATEST(requester_id, addressee_id));
CREATE INDEX IF NOT EXISTS friendships_addressee_idx ON public.friendships (addressee_id);

ALTER TABLE public.friendships ENABLE ROW LEVEL SECURITY;
-- No policies: friends are read and changed only through /api/friends.

-- ---------------------------------------------------------------------
-- send_friend_request
-- Purpose : Ask to be friends. If the other player already asked us, this
--           accepts their request instead, so nobody gets stuck waiting.
-- Output  : 'requested', 'accepted', 'already_requested' or 'already_friends'.
--           Raises 'self' or 'too_many_requests' (50 unanswered at most).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.send_friend_request(p_from UUID, p_to UUID)
RETURNS TEXT
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    max_pending CONSTANT INTEGER := 50;
    existing    friendships;
BEGIN
    IF p_from = p_to THEN
        RAISE EXCEPTION 'self';
    END IF;

    SELECT * INTO existing
    FROM friendships
    WHERE (requester_id = p_from AND addressee_id = p_to)
       OR (requester_id = p_to AND addressee_id = p_from)
    FOR UPDATE;

    IF FOUND THEN
        IF existing.status = 'accepted' THEN
            RETURN 'already_friends';
        END IF;
        IF existing.requester_id = p_to THEN
            UPDATE friendships
            SET status = 'accepted', responded_at = NOW()
            WHERE requester_id = p_to AND addressee_id = p_from;
            RETURN 'accepted';
        END IF;
        RETURN 'already_requested';
    END IF;

    IF (SELECT COUNT(*) FROM friendships WHERE requester_id = p_from AND status = 'pending') >= max_pending THEN
        RAISE EXCEPTION 'too_many_requests';
    END IF;

    INSERT INTO friendships (requester_id, addressee_id) VALUES (p_from, p_to);
    RETURN 'requested';
EXCEPTION
    WHEN unique_violation THEN
        -- Both players asked at the same moment: one request is enough.
        RETURN 'already_requested';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.send_friend_request(UUID, UUID) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.send_friend_request(UUID, UUID) TO service_role;

-- ---------------------------------------------------------------------
-- room_invites: "come play with me" from one friend to another. The
-- server checks they are friends before inserting; the recipient's
-- browser reads only rows addressed to them, live via Realtime.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.room_invites (
    id         BIGSERIAL   PRIMARY KEY,
    to_user    UUID        NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    from_user  UUID        NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    from_name  TEXT        NOT NULL CHECK (char_length(from_name) BETWEEN 1 AND 20),
    room_code  TEXT        NOT NULL,
    game_type  TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS room_invites_to_idx ON public.room_invites (to_user, created_at);

ALTER TABLE public.room_invites ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read invites sent to them" ON public.room_invites;
CREATE POLICY "Users read invites sent to them"
    ON public.room_invites FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = to_user);

REVOKE ALL ON public.player_ratings, public.friendships, public.room_invites FROM anon, authenticated;
GRANT SELECT ON public.room_invites TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.player_ratings, public.friendships, public.room_invites TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.room_invites_id_seq TO service_role;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'room_invites'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.room_invites;
    END IF;
END;
$$;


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

-- Browsers can't read or change rooms at all (no policies), so nobody can
-- list every room and its code. The app loads one room at a time through
-- its API, and hears about changes from the broadcast below.

-- room_private has no policies at all: only the server's secret key can use it.

-- Each save of a room is announced on the Realtime topic "room-<CODE>" (only the
-- new version number), so players who know the code can load the room again.
CREATE OR REPLACE FUNCTION public.broadcast_room_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    PERFORM realtime.send(jsonb_build_object('version', NEW.version), 'changed', 'room-' || NEW.code, FALSE);
    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.broadcast_room_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS rooms_broadcast_change ON public.rooms;
CREATE TRIGGER rooms_broadcast_change
    AFTER UPDATE ON public.rooms
    FOR EACH ROW
    EXECUTE FUNCTION public.broadcast_room_change();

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
GRANT SELECT ON public.room_emotes TO anon, authenticated;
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
--           p_rating_places -> finishing places of a ranked game (see
--                       apply_game_rating), applied in the same transaction.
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
    p_awards           JSONB,
    p_rating_places    JSONB DEFAULT NULL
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

    IF p_rating_places IS NOT NULL AND jsonb_array_length(p_rating_places) >= 2 THEN
        PERFORM apply_game_rating(p_game_type, p_rating_places);
    END IF;

    RETURN NEXT updated_room;
END;
$$;

-- Only the server (secret key = service_role) may call it.
REVOKE EXECUTE ON FUNCTION public.save_room_state(UUID, INTEGER, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_room_state(UUID, INTEGER, TEXT, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB)
    TO service_role;

-- ---------------------------------------------------------------------
-- cleanup_old_rooms
-- Purpose : Rooms are temporary, so delete ones nobody has touched for a
--           day (their room_private and room_emotes rows go with them via
--           ON DELETE CASCADE), and emotes and friend invites older than an
--           hour (they are only useful for a few minutes).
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
    DELETE FROM public.room_invites WHERE created_at < NOW() - INTERVAL '1 hour';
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

-- =====================================================================
-- Chat between friends (see migrations/20261214_friend_chat.sql)
-- =====================================================================
-- ---------------------------------------------------------------------
-- friend_messages: private chat between two friends. The server checks
-- they are friends before inserting (via /api/friends/:id/messages);
-- browsers can only read messages they sent or received, live via
-- Realtime. Ending a friendship deletes the pair's messages.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.friend_messages (
    id           BIGSERIAL   PRIMARY KEY,
    sender_id    UUID        NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    recipient_id UUID        NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    sender_name  TEXT        NOT NULL CHECK (char_length(sender_name) BETWEEN 1 AND 20),
    body         TEXT        NOT NULL CHECK (char_length(body) BETWEEN 1 AND 500),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    read_at      TIMESTAMPTZ,
    CHECK (sender_id <> recipient_id)
);

CREATE INDEX IF NOT EXISTS friend_messages_pair_idx
    ON public.friend_messages (LEAST(sender_id, recipient_id), GREATEST(sender_id, recipient_id), created_at DESC);
CREATE INDEX IF NOT EXISTS friend_messages_unread_idx
    ON public.friend_messages (recipient_id, sender_id) WHERE read_at IS NULL;
CREATE INDEX IF NOT EXISTS friend_messages_sender_idx
    ON public.friend_messages (sender_id, created_at);

ALTER TABLE public.friend_messages ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read their own chats" ON public.friend_messages;
CREATE POLICY "Users read their own chats"
    ON public.friend_messages FOR SELECT TO authenticated
    USING ((SELECT auth.uid()) = sender_id OR (SELECT auth.uid()) = recipient_id);

REVOKE ALL ON public.friend_messages FROM anon, authenticated;
GRANT SELECT ON public.friend_messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.friend_messages TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.friend_messages_id_seq TO service_role;

-- Unfriending (decline, cancel or remove) clears the pair's chat history.
CREATE OR REPLACE FUNCTION public.delete_friend_messages()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    DELETE FROM public.friend_messages
    WHERE (sender_id = OLD.requester_id AND recipient_id = OLD.addressee_id)
       OR (sender_id = OLD.addressee_id AND recipient_id = OLD.requester_id);
    RETURN OLD;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.delete_friend_messages() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS friendships_delete_messages ON public.friendships;
CREATE TRIGGER friendships_delete_messages
    AFTER DELETE ON public.friendships
    FOR EACH ROW EXECUTE FUNCTION public.delete_friend_messages();

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'friend_messages'
    ) THEN
        ALTER PUBLICATION supabase_realtime ADD TABLE public.friend_messages;
    END IF;
END;
$$;

-- ---------------------------------------------------------------------
-- push_subscriptions: one row per phone or browser that turned
-- notifications on. Only the server (secret key) reads or writes it,
-- through /api/push; browsers have no access. Deleting a profile
-- deletes its devices. The server also removes a row when the push
-- service says the device is gone (app removed, permission taken back).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.push_subscriptions (
    endpoint     TEXT        PRIMARY KEY CHECK (char_length(endpoint) BETWEEN 1 AND 1000),
    user_id      UUID        NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
    p256dh       TEXT        NOT NULL CHECK (char_length(p256dh) BETWEEN 1 AND 200),
    auth_key     TEXT        NOT NULL CHECK (char_length(auth_key) BETWEEN 1 AND 100),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS push_subscriptions_user_idx
    ON public.push_subscriptions (user_id, updated_at DESC);

ALTER TABLE public.push_subscriptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.push_subscriptions FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.push_subscriptions TO service_role;

-- ---------------------------------------------------------------------
-- notification_settings: which kinds of push a player wants, on every
-- device. No row means everything is on. Server-only, like the above.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.notification_settings (
    user_id      UUID        PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
    invites      BOOLEAN     NOT NULL DEFAULT TRUE,
    messages     BOOLEAN     NOT NULL DEFAULT TRUE,
    friends      BOOLEAN     NOT NULL DEFAULT TRUE,
    updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.notification_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.notification_settings FROM anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.notification_settings TO service_role;

-- ---------------------------------------------------------------------
-- steam_releases: games released on Steam in the last 30 days, for the
-- "New on Steam" page. The daily GitHub Action (save_steam_releases,
-- server secret key) adds and updates rows, one per Steam app id.
-- Anyone may read it (it's public store data); only the server writes.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.steam_releases (
    app_id               BIGINT      PRIMARY KEY CHECK (app_id > 0),
    name                 TEXT        NOT NULL CHECK (char_length(name) BETWEEN 1 AND 300),
    release_date         DATE        NOT NULL,
    image_url            TEXT        CHECK (image_url IS NULL OR char_length(image_url) <= 600),
    store_url            TEXT        NOT NULL CHECK (char_length(store_url) <= 300),
    price_cents          INTEGER     CHECK (price_cents IS NULL OR price_cents >= 0),
    original_price_cents INTEGER     CHECK (original_price_cents IS NULL OR original_price_cents >= 0),
    discount_percent     SMALLINT    NOT NULL DEFAULT 0 CHECK (discount_percent BETWEEN 0 AND 100),
    is_free              BOOLEAN     NOT NULL DEFAULT FALSE,
    popularity_rank      INTEGER     CHECK (popularity_rank IS NULL OR popularity_rank > 0),
    first_seen_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS steam_releases_release_date_idx
    ON public.steam_releases (release_date DESC, popularity_rank);

ALTER TABLE public.steam_releases ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.steam_releases FROM anon, authenticated;
GRANT SELECT ON public.steam_releases TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.steam_releases TO service_role;

DROP POLICY IF EXISTS "Anyone can read Steam releases" ON public.steam_releases;
CREATE POLICY "Anyone can read Steam releases"
    ON public.steam_releases FOR SELECT
    TO anon, authenticated
    USING (TRUE);

-- ---------------------------------------------------------------------
-- cleanup_old_steam_releases
-- Purpose : Deletes games released more than 30 days ago and returns
--           how many rows went. Touches nothing but steam_releases.
-- Runs    : inside the database, with no cron job: the trigger below
--           calls it after every write to steam_releases, and
--           save_steam_releases calls it at the end of each daily run.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cleanup_old_steam_releases()
RETURNS INTEGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    removed INTEGER;
BEGIN
    DELETE FROM public.steam_releases WHERE release_date < CURRENT_DATE - 30;
    GET DIAGNOSTICS removed = ROW_COUNT;
    RETURN removed;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.cleanup_old_steam_releases() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cleanup_old_steam_releases() TO service_role;

-- Trigger: once per INSERT/UPDATE statement (not per row), old rows are
-- removed, so the table never keeps games older than 30 days whoever writes.
CREATE OR REPLACE FUNCTION public.steam_releases_after_write()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    PERFORM public.cleanup_old_steam_releases();
    RETURN NULL;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.steam_releases_after_write() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS steam_releases_cleanup ON public.steam_releases;
CREATE TRIGGER steam_releases_cleanup
    AFTER INSERT OR UPDATE ON public.steam_releases
    FOR EACH STATEMENT
    EXECUTE FUNCTION public.steam_releases_after_write();

-- ---------------------------------------------------------------------
-- save_steam_releases
-- Purpose : The daily GitHub Action sends the games it scraped as one
--           JSON array; this saves them in a single transaction (one row
--           per Steam app id; name, picture, price and rank refresh,
--           first_seen_at is kept), skips anything outside the last 30
--           days, deletes rows older than 30 days, and returns
--           {"saved": n, "deleted": n}.
-- Called  : POST /rest/v1/rpc/save_steam_releases with the secret key
--           (scripts/steam-releases-job.ts). Server role only.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_steam_releases(p_rows JSONB)
RETURNS JSONB
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
    saved   INTEGER := 0;
    removed INTEGER := 0;
BEGIN
    IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
        RAISE EXCEPTION 'save_steam_releases expects a JSON array';
    END IF;

    -- Old rows first, so the count is right (the trigger would otherwise delete them silently).
    removed := public.cleanup_old_steam_releases();

    INSERT INTO public.steam_releases AS s (
        app_id, name, release_date, image_url, store_url, price_cents,
        original_price_cents, discount_percent, is_free, popularity_rank, updated_at
    )
    SELECT DISTINCT ON (r.app_id)
        r.app_id, left(r.name, 300), r.release_date, r.image_url, r.store_url, r.price_cents,
        r.original_price_cents, COALESCE(r.discount_percent, 0), COALESCE(r.is_free, FALSE),
        r.popularity_rank, NOW()
    FROM jsonb_to_recordset(p_rows) AS r(
        app_id BIGINT, name TEXT, release_date DATE, image_url TEXT, store_url TEXT,
        price_cents INTEGER, original_price_cents INTEGER, discount_percent SMALLINT,
        is_free BOOLEAN, popularity_rank INTEGER
    )
    WHERE r.app_id > 0
      AND r.name IS NOT NULL AND r.name <> ''
      AND r.store_url IS NOT NULL
      AND r.release_date BETWEEN CURRENT_DATE - 30 AND CURRENT_DATE + 1
    ORDER BY r.app_id, r.popularity_rank NULLS LAST
    ON CONFLICT (app_id) DO UPDATE SET
        name                 = EXCLUDED.name,
        release_date         = EXCLUDED.release_date,
        image_url            = EXCLUDED.image_url,
        store_url            = EXCLUDED.store_url,
        price_cents          = EXCLUDED.price_cents,
        original_price_cents = EXCLUDED.original_price_cents,
        discount_percent     = EXCLUDED.discount_percent,
        is_free              = EXCLUDED.is_free,
        popularity_rank      = EXCLUDED.popularity_rank,
        updated_at           = NOW();
    GET DIAGNOSTICS saved = ROW_COUNT;
    RETURN jsonb_build_object('saved', saved, 'deleted', removed);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.save_steam_releases(JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_steam_releases(JSONB) TO service_role;

-- No cron job: if an earlier version of this file scheduled one, remove it.
DO $$
DECLARE
    found BOOLEAN := FALSE;
BEGIN
    IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
        EXECUTE 'SELECT EXISTS (SELECT 1 FROM cron.job WHERE jobname = ''cleanup-steam-releases'')' INTO found;
        IF found THEN
            EXECUTE 'SELECT cron.unschedule(''cleanup-steam-releases'')';
        END IF;
    END IF;
END;
$$;
