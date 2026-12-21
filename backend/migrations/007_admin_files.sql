-- =====================================================================
-- Migration 007: Admin Files (the "Files" section of the admin console)
-- =====================================================================
-- A private file space for admins: folders, uploads, stars, trash, and
-- sharing files or whole folders with other admins (viewer / editor), or
-- with the whole admin team at once.
--
--   admin_files          one row per file or folder (folders nest)
--   admin_file_shares    who else can open an item, and as what
--   admin_file_stars     each admin's starred items
--   admin_file_activity  history: uploads, renames, moves, shares…
--
-- The file contents live in the private Storage bucket "admin-files".
-- Browsers never read the bucket or these tables directly: everything goes
-- through the backend (/api/files, admin login + two-step verification),
-- which hands out short-lived signed links. Row Level Security is on with
-- no policies and the anon / authenticated roles have no grants.
-- Purely additive; safe to run more than once.
--
-- Run once in Supabase → SQL Editor → New query → paste → Run.
-- =====================================================================

CREATE TABLE IF NOT EXISTS public.admin_files (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    kind text NOT NULL CHECK (kind IN ('file', 'folder')),
    name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 200),
    parent_id uuid REFERENCES public.admin_files(id) ON DELETE CASCADE,
    owner_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
    storage_path text UNIQUE,
    mime_type text,
    size_bytes bigint NOT NULL DEFAULT 0 CHECK (size_bytes >= 0),
    description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
    color text CHECK (color IS NULL OR color ~ '^[a-z]{1,20}$'),
    team_access text CHECK (team_access IS NULL OR team_access IN ('viewer', 'editor')),
    trashed_at timestamptz,
    trashed_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CHECK ((kind = 'file') = (storage_path IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS admin_files_parent_idx ON public.admin_files (parent_id);
CREATE INDEX IF NOT EXISTS admin_files_owner_idx ON public.admin_files (owner_id);
CREATE INDEX IF NOT EXISTS admin_files_trashed_idx ON public.admin_files (trashed_at) WHERE trashed_at IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.admin_file_shares (
    file_id uuid NOT NULL REFERENCES public.admin_files(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    role text NOT NULL CHECK (role IN ('viewer', 'editor')),
    shared_by uuid REFERENCES public.users(id) ON DELETE SET NULL,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (file_id, user_id)
);

CREATE INDEX IF NOT EXISTS admin_file_shares_user_idx ON public.admin_file_shares (user_id);

CREATE TABLE IF NOT EXISTS public.admin_file_stars (
    user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
    file_id uuid NOT NULL REFERENCES public.admin_files(id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (user_id, file_id)
);

CREATE TABLE IF NOT EXISTS public.admin_file_activity (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    file_id uuid NOT NULL REFERENCES public.admin_files(id) ON DELETE CASCADE,
    actor_id uuid REFERENCES public.users(id) ON DELETE SET NULL,
    action text NOT NULL CHECK (char_length(action) BETWEEN 1 AND 40),
    details jsonb NOT NULL DEFAULT '{}'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_file_activity_file_idx ON public.admin_file_activity (file_id, created_at DESC);

-- Keep updated_at current on every change.
CREATE OR REPLACE FUNCTION public.admin_files_touch() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS admin_files_touch ON public.admin_files;
CREATE TRIGGER admin_files_touch BEFORE UPDATE ON public.admin_files
    FOR EACH ROW EXECUTE FUNCTION public.admin_files_touch();

-- Backend only: RLS on, no policies, no browser grants.
ALTER TABLE public.admin_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_file_shares ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_file_stars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_file_activity ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.admin_files, public.admin_file_shares, public.admin_file_stars, public.admin_file_activity FROM anon, authenticated;
GRANT ALL ON public.admin_files, public.admin_file_shares, public.admin_file_stars, public.admin_file_activity TO service_role;

-- The private bucket for file contents (50 MB per file). The backend also
-- creates it on first use, so this is only a safety net.
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('admin-files', 'admin-files', false, 52428800)
ON CONFLICT (id) DO NOTHING;
