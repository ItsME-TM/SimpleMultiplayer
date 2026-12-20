-- =====================================================================
-- 2026-12-20: "New on Steam" list
-- Additive and safe on a live database: one new table that starts empty,
-- a cleanup function and trigger (old rows delete themselves, no cron job)
-- and save_steam_releases, which the daily GitHub Action calls.
-- Nothing existing is changed or deleted. Safe to run more than once.
-- Apply this BEFORE deploying the app version that uses it.
-- =====================================================================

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
