-- =====================================================================
-- 2026-12-11: automatic cleanup of old rooms and emotes
--   * cleanup_old_rooms(): deletes rooms idle for 24h (cascades to
--     room_private and room_emotes) and emotes older than 1 hour.
--   * pg_cron runs it every hour.
--   * Drops save_room_update, replaced by save_room_state in PR #9.
-- Accounts, coins, coin history and bought items are never touched.
-- =====================================================================

DROP FUNCTION IF EXISTS public.save_room_update(UUID, INTEGER, TEXT, JSONB, JSONB, JSONB, JSONB, JSONB, JSONB);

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
