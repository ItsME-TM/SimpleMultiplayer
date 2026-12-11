-- =====================================================================
-- 2026-12-11: lobby rooms and party games (3+ players)
-- Additive and safe on a live database: no data is deleted, open rooms keep working.
--   * rooms.members  : everyone in the room (seated or watching), up to 8.
--   * rooms.game_type: may be NULL in a fresh lobby; new party games allowed.
--   * rooms.status   : new 'lobby' value (friends picking the next game).
--   * room_emotes.seat: any member position 0-7.
--   * save_room_state: like save_room_update, but also saves game_type and members.
--     save_room_update is kept so the old app version works until it is replaced.
-- =====================================================================

ALTER TABLE public.rooms ADD COLUMN IF NOT EXISTS members JSONB NOT NULL DEFAULT '[]'::JSONB;
ALTER TABLE public.rooms ALTER COLUMN game_type DROP NOT NULL;

ALTER TABLE public.rooms DROP CONSTRAINT IF EXISTS rooms_game_type_check;
ALTER TABLE public.rooms ADD CONSTRAINT rooms_game_type_check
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
                    'unique-pick', 'card-chain'
    ));

ALTER TABLE public.rooms DROP CONSTRAINT IF EXISTS rooms_status_check;
ALTER TABLE public.rooms ADD CONSTRAINT rooms_status_check
    CHECK (status IN ('lobby', 'waiting', 'playing', 'finished'));

ALTER TABLE public.room_emotes DROP CONSTRAINT IF EXISTS room_emotes_seat_check;
ALTER TABLE public.room_emotes ADD CONSTRAINT room_emotes_seat_check
    CHECK (seat BETWEEN 0 AND 7);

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
