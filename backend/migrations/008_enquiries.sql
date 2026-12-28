-- =====================================================================
-- Migration 008: Enquiries (messages sent from the public website)
-- =====================================================================
-- The contact form on the home page, and institutes asking for access,
-- are saved here and shown to admins under "Enquiries".
--
-- Security: reachable ONLY through the backend (/api/enquiries). Anyone may
-- send one; only admins with two-step verification can read or change them.
-- Row Level Security is on with no policies and the browser roles have no
-- grants. Purely additive; safe to run more than once.
--
-- Run once in Supabase → SQL Editor → New query → paste → Run.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.enquiries (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    source text NOT NULL DEFAULT 'contact' CHECK (source IN ('contact', 'institute')),
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
    institute_name text CHECK (institute_name IS NULL OR char_length(institute_name) <= 160),
    email text NOT NULL CHECK (char_length(email) <= 200),
    phone text NOT NULL CHECK (char_length(phone) <= 30),
    message text NOT NULL DEFAULT '' CHECK (char_length(message) <= 4000),
    status text NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'contacted', 'closed')),
    handled_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
    handled_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS enquiries_created_idx ON public.enquiries (created_at DESC);
CREATE INDEX IF NOT EXISTS enquiries_new_idx ON public.enquiries (created_at DESC) WHERE status = 'new';

ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.enquiries FROM anon, authenticated;
GRANT ALL ON public.enquiries TO service_role;
