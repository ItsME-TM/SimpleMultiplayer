-- =====================================================================
-- 2026-12-17: phone push notifications
-- Additive and safe on a live database: two new tables that start empty.
-- Nothing existing is changed or deleted.
-- Apply this BEFORE deploying the app version that uses it.
-- =====================================================================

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
