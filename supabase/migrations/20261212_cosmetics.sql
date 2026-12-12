-- =====================================================================
-- 2026-12-12: show-off cosmetics (animated frames, name effects, badges)
-- Additive and safe on a live database: three new nullable columns, no data
-- changed. The server checks ownership against the store catalog before
-- writing them; browsers still only read their own profile row.
-- =====================================================================

ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS frame   TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS name_fx TEXT;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS badge   TEXT;
