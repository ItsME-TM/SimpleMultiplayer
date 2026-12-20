-- =====================================================================
-- 2026-12-20: "New on Steam" list
-- Additive and safe on a live database: one new table that starts empty,
-- one cleanup function and one nightly pg_cron job.
-- Nothing existing is changed or deleted. Safe to run more than once.
-- Apply this BEFORE deploying the app version that uses it.
-- =====================================================================

-- ---------------------------------------------------------------------
-- steam_releases: games released on Steam in the last 30 days, for the
-- "New on Steam" page. The daily job (GET /api/cron/steam-releases,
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
-- Runs    : at the end of every daily job, and on its own every night
--           via pg_cron (job 'cleanup-steam-releases'), so old rows go
--           even on a day the job can't reach Steam.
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

CREATE EXTENSION IF NOT EXISTS pg_cron;
-- Every night at 00:40 UTC (6:10 AM in Sri Lanka). Scheduling the same job name again replaces it, so re-runs are safe.
SELECT cron.schedule('cleanup-steam-releases', '40 0 * * *', 'SELECT public.cleanup_old_steam_releases()');
