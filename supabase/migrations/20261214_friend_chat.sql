-- =====================================================================
-- 2026-12-14: chat between friends
-- Additive and safe on a live database: one new table that starts empty,
-- one trigger on friendships, and nothing existing is changed or deleted.
-- Apply this BEFORE deploying the app version that uses it.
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
