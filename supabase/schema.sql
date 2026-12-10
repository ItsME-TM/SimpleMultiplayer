-- =====================================================================
-- Simple Multiplayer - database schema
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> Run.
-- It is safe to run again (it drops and recreates the game tables).
-- =====================================================================

DROP FUNCTION IF EXISTS public.save_room_update(UUID, INTEGER, TEXT, JSONB, JSONB, JSONB, JSONB);
DROP TABLE IF EXISTS public.room_private;
DROP TABLE IF EXISTS public.rooms;

-- ---------------------------------------------------------------------
-- rooms: public game state. Everyone can read it, nobody but the
-- Next.js server (secret key) can write it.
-- ---------------------------------------------------------------------
CREATE TABLE public.rooms (
    id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
    code        TEXT        NOT NULL UNIQUE,
    game_type   TEXT        NOT NULL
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
                    'corner-race', 'word-race', 'bluff-dice'
                )),
    status      TEXT        NOT NULL DEFAULT 'waiting'
                CHECK (status IN ('waiting', 'playing', 'finished')),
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
--   secret        : hidden game data (e.g. rock-paper-scissors picks,
--                   number-duel numbers, memory-match layout, hidden-fleet ships)
-- ---------------------------------------------------------------------
CREATE TABLE public.room_private (
    room_id        UUID  PRIMARY KEY REFERENCES public.rooms (id) ON DELETE CASCADE,
    player_tokens  JSONB NOT NULL DEFAULT '{}'::JSONB,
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
-- Table privileges
-- Newer Supabase projects no longer grant API roles access to tables
-- created in the SQL Editor, so grant exactly what the app needs.
-- RLS above still decides which rows anon can actually see.
-- ---------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
REVOKE ALL ON public.rooms, public.room_private FROM anon, authenticated;
GRANT SELECT ON public.rooms TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.rooms, public.room_private TO service_role;

-- ---------------------------------------------------------------------
-- save_room_update
-- Purpose : Save a room's public and private data in ONE transaction,
--           only if nobody else saved it first (optimistic locking).
-- Params  : p_room_id, p_expected_version (version the caller read),
--           p_status, p_players, p_state  -> new public values
--           p_player_tokens, p_secret      -> new private values
-- Output  : the updated rooms row, or no rows when the version changed
--           (the caller then reloads and retries).
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.save_room_update(
    p_room_id          UUID,
    p_expected_version INTEGER,
    p_status           TEXT,
    p_players          JSONB,
    p_state            JSONB,
    p_player_tokens    JSONB,
    p_secret           JSONB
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
        secret        = p_secret
    WHERE room_id = p_room_id;

    RETURN NEXT updated_room;
END;
$$;

-- Only the server (secret key = service_role) may call it.
REVOKE EXECUTE ON FUNCTION public.save_room_update(UUID, INTEGER, TEXT, JSONB, JSONB, JSONB, JSONB)
    FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.save_room_update(UUID, INTEGER, TEXT, JSONB, JSONB, JSONB, JSONB)
    TO service_role;

-- ---------------------------------------------------------------------
-- Realtime: broadcast row changes of rooms to subscribed browsers.
-- ---------------------------------------------------------------------
ALTER PUBLICATION supabase_realtime ADD TABLE public.rooms;
