-- =====================================================================
-- 2026-12-15: new players start with 1,000 coins (was 50)
-- Only changes the column default, so existing players keep their coins.
-- The app also sets the starting coins itself when it creates a profile
-- (STARTING_COINS in src/lib/store/catalog.ts), so this keeps the two in step.
-- =====================================================================

ALTER TABLE public.profiles ALTER COLUMN coins SET DEFAULT 1000;
