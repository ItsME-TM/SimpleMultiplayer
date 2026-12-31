-- =====================================================================
-- 2026-12-31: rooms stop being readable by anyone, and the daily coin
-- cap can no longer be passed by two games ending at the same moment.
--
-- Run this AFTER the app update that loads rooms through /api/rooms/:code
-- is live. Until then the old app reads rooms straight from the table.
-- Safe to run more than once.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Rooms: browsers can no longer read the table, so nobody can list
--    every room and its code with the public key. The app loads one room
--    at a time through its own API, and hears about changes from a
--    Realtime broadcast on the topic "room-<CODE>", which only people
--    who know the code can listen to.
-- ---------------------------------------------------------------------
DROP POLICY IF EXISTS "Anyone can read rooms" ON public.rooms;
REVOKE SELECT ON public.rooms FROM anon, authenticated;

CREATE OR REPLACE FUNCTION public.broadcast_room_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    -- Only the new version number goes out; the room itself is loaded through the API.
    PERFORM realtime.send(
        jsonb_build_object('version', NEW.version),
        'changed',
        'room-' || NEW.code,
        FALSE
    );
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
-- 2. award_game_coins: lock the player's profile row before adding up
--    today's coins, so two games ending at once are counted one after
--    the other and can't both slip under the 200-a-day cap.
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

REVOKE EXECUTE ON FUNCTION public.award_game_coins(JSONB, TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.award_game_coins(JSONB, TEXT) TO service_role;
