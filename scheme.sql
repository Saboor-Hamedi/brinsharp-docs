-- ============================================================================
-- Lumina Documentation Portal — Supabase PostgreSQL Schema (scheme.sql)
-- ============================================================================
-- How to use:
--   1. Open your Supabase project -> SQL Editor -> New query.
--   2. Paste this entire file and click "Run".
--   3. Copy your Project URL and Service Role Key into your server environment:
--        SUPABASE_URL=https://<your-project-ref>.supabase.co
--        SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
--      (Never expose SUPABASE_SERVICE_ROLE_KEY in client-side VITE_* variables.)
--
-- Features included:
--   - pg_trgm trigram fuzzy search + unaccent + tsvector weighted full-text search
--   - GIN trigram indexes on title, slug, excerpt, tags_text, and content
--   - Weighted search_docs() RPC combining ts_rank_cd + pg_trgm similarity()
--   - Automatic updated_at, tags_text, and search_vector maintenance triggers
--   - Strict Row Level Security (RLS) policies on every table
--   - Revision snapshots, reader feedback, user profiles, bookmarks, & audit log
-- ============================================================================

-- 1. Required extensions ------------------------------------------------------
create extension if not exists pgcrypto;
create extension if not exists pg_trgm;
create extension if not exists unaccent;

-- 2. Enum types ---------------------------------------------------------------
do $$
begin
  if not exists (select 1 from pg_type where typname = 'doc_status') then
    create type public.doc_status as enum ('published', 'draft', 'archived');
  end if;
  if not exists (select 1 from pg_type where typname = 'user_access_role') then
    create type public.user_access_role as enum ('admin', 'member');
  end if;
  if not exists (select 1 from pg_type where typname = 'audit_category') then
    create type public.audit_category as enum ('auth', 'content');
  end if;
end $$;

-- 3. User profiles (maps 1:1 with Supabase auth.users or app user IDs) --------
create table if not exists public.user_profiles (
  id text primary key default ('usr-' || gen_random_uuid()::text),
  auth_uid uuid unique references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  email text not null unique,
  role_label text not null default 'Documentation Reader',
  access_role public.user_access_role not null default 'member',
  bio text not null default 'Building calm, local-first docs inside Lumina.',
  accent_color text not null default '#0f6e66',
  token_version integer not null default 1 check (token_version >= 1),
  created_at timestamptz not null default now(),
  last_login_at timestamptz not null default now()
);

create index if not exists idx_user_profiles_email_lower
  on public.user_profiles (lower(email));
create index if not exists idx_user_profiles_access_role
  on public.user_profiles (access_role);

-- 4. Documentation categories -------------------------------------------------
create table if not exists public.doc_categories (
  id text primary key check (id ~ '^[a-z0-9-]+$'),
  name text not null check (char_length(name) between 1 and 60),
  description text not null default '',
  sort_order integer not null default 1 check (sort_order >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_doc_categories_order
  on public.doc_categories (sort_order asc);

-- 5. Documentation posts (with trigram + full-text search columns) ------------
create table if not exists public.doc_posts (
  id text primary key default ('post-' || left(gen_random_uuid()::text, 12)),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  title text not null check (char_length(title) between 2 and 140),
  excerpt text not null default '',
  category_id text not null references public.doc_categories (id) on delete restrict,
  status public.doc_status not null default 'draft',
  sort_order integer not null default 1 check (sort_order between 1 and 9999),
  featured boolean not null default false,
  tags text[] not null default '{}'::text[],
  tags_text text not null default '',
  content text not null check (char_length(btrim(content)) > 0),
  author text not null default 'Admin',
  author_id text references public.user_profiles (id) on delete set null,
  search_vector tsvector,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Standard lookup indexes
create index if not exists idx_doc_posts_status_order
  on public.doc_posts (status, sort_order asc);
create index if not exists idx_doc_posts_category
  on public.doc_posts (category_id);
create index if not exists idx_doc_posts_featured
  on public.doc_posts (featured) where status = 'published';
create index if not exists idx_doc_posts_updated_at
  on public.doc_posts (updated_at desc);
create index if not exists idx_doc_posts_tags_gin
  on public.doc_posts using gin (tags);

-- Weighted full-text search index (GIN)
create index if not exists idx_doc_posts_search_vector_gin
  on public.doc_posts using gin (search_vector);

-- pg_trgm trigram indexes for typo-tolerant & substring search (GIN)
create index if not exists idx_doc_posts_title_trgm
  on public.doc_posts using gin (title gin_trgm_ops);
create index if not exists idx_doc_posts_slug_trgm
  on public.doc_posts using gin (slug gin_trgm_ops);
create index if not exists idx_doc_posts_excerpt_trgm
  on public.doc_posts using gin (excerpt gin_trgm_ops);
create index if not exists idx_doc_posts_tags_text_trgm
  on public.doc_posts using gin (tags_text gin_trgm_ops);
create index if not exists idx_doc_posts_content_trgm
  on public.doc_posts using gin (content gin_trgm_ops);

-- 6. Revision history snapshots (latest kept per post via app/trigger) --------
create table if not exists public.doc_revisions (
  id text primary key default ('rev-' || gen_random_uuid()::text),
  post_id text not null references public.doc_posts (id) on delete cascade,
  title text not null,
  excerpt text not null default '',
  category_id text not null,
  status public.doc_status not null default 'draft',
  tags text[] not null default '{}'::text[],
  content text not null,
  author text not null default 'Admin',
  note text not null default 'Saved revision',
  word_count integer not null default 0 check (word_count >= 0),
  saved_at timestamptz not null default now()
);

create index if not exists idx_doc_revisions_post_saved
  on public.doc_revisions (post_id, saved_at desc);

-- 7. Reader helpfulness feedback ----------------------------------------------
create table if not exists public.doc_feedback (
  post_id text primary key references public.doc_posts (id) on delete cascade,
  helpful integer not null default 0 check (helpful >= 0),
  not_helpful integer not null default 0 check (not_helpful >= 0),
  updated_at timestamptz not null default now()
);

-- 8. User bookmarks -----------------------------------------------------------
create table if not exists public.user_bookmarks (
  user_id text not null references public.user_profiles (id) on delete cascade,
  post_id text not null references public.doc_posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

-- 9. Site configuration (single row) ------------------------------------------
create table if not exists public.site_config (
  id smallint primary key default 1 check (id = 1),
  site_name text not null default 'Lumina Docs',
  tagline text not null default 'Local-first workspace documentation.',
  repo_url text not null default 'https://github.com/Saboor-Hamedi/lumina',
  license text not null default 'MIT',
  admin_name text not null default 'Workspace Admin',
  default_export_theme text not null default 'dark'
    check (default_export_theme in ('light', 'dark')),
  updated_at timestamptz not null default now()
);

-- 10. Audit log ---------------------------------------------------------------
create table if not exists public.audit_events (
  id text primary key default ('evt-' || gen_random_uuid()::text),
  timestamp timestamptz not null default now(),
  category public.audit_category not null,
  action text not null,
  actor_id text,
  actor_name text not null default 'System',
  target text not null default '',
  summary text not null default '',
  ip text not null default ''
);

create index if not exists idx_audit_events_timestamp
  on public.audit_events (timestamp desc);
create index if not exists idx_audit_events_category
  on public.audit_events (category, timestamp desc);

-- 11. Triggers: keep updated_at, tags_text & weighted search_vector in sync ---
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.sync_doc_post_search_fields()
returns trigger
language plpgsql
as $$
begin
  new.tags_text := array_to_string(coalesce(new.tags, '{}'::text[]), ' ');
  new.search_vector :=
    setweight(to_tsvector('english', unaccent(coalesce(new.title, ''))), 'A') ||
    setweight(to_tsvector('english', unaccent(replace(coalesce(new.slug, ''), '-', ' '))), 'A') ||
    setweight(to_tsvector('english', unaccent(coalesce(new.tags_text, ''))), 'B') ||
    setweight(to_tsvector('english', unaccent(coalesce(new.excerpt, ''))), 'B') ||
    setweight(to_tsvector('english', unaccent(coalesce(new.content, ''))), 'C');
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_doc_categories_updated_at on public.doc_categories;
create trigger trg_doc_categories_updated_at
  before update on public.doc_categories
  for each row execute function public.set_updated_at();

drop trigger if exists trg_doc_posts_search_fields on public.doc_posts;
create trigger trg_doc_posts_search_fields
  before insert or update on public.doc_posts
  for each row execute function public.sync_doc_post_search_fields();

drop trigger if exists trg_doc_feedback_updated_at on public.doc_feedback;
create trigger trg_doc_feedback_updated_at
  before update on public.doc_feedback
  for each row execute function public.set_updated_at();

drop trigger if exists trg_site_config_updated_at on public.site_config;
create trigger trg_site_config_updated_at
  before update on public.site_config
  for each row execute function public.set_updated_at();

-- 12. Atomic feedback counter RPC ---------------------------------------------
create or replace function public.record_doc_feedback(
  target_post_id text,
  is_helpful boolean
)
returns table (helpful integer, not_helpful integer)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.doc_posts
    where id = target_post_id and status = 'published'
  ) then
    raise exception 'Published document not found' using errcode = 'P0002';
  end if;

  insert into public.doc_feedback (post_id, helpful, not_helpful)
  values (
    target_post_id,
    case when is_helpful then 1 else 0 end,
    case when is_helpful then 0 else 1 end
  )
  on conflict (post_id) do update
  set helpful = public.doc_feedback.helpful + case when is_helpful then 1 else 0 end,
      not_helpful = public.doc_feedback.not_helpful + case when is_helpful then 0 else 1 end,
      updated_at = now();

  return query
  select df.helpful, df.not_helpful
  from public.doc_feedback df
  where df.post_id = target_post_id;
end;
$$;

-- 13. Hybrid Trigram + Full-Text Search RPC (used by /api/docs/search) --------
create or replace function public.search_docs(
  query_text text default '',
  filter_category text default null,
  filter_tag text default null,
  include_unpublished boolean default false,
  max_results integer default 20
)
returns table (
  id text,
  slug text,
  title text,
  excerpt text,
  category_id text,
  category_name text,
  status public.doc_status,
  sort_order integer,
  featured boolean,
  tags text[],
  author text,
  updated_at timestamptz,
  score double precision,
  match_source text,
  snippet text
)
language sql
stable
set search_path = public
as $$
  with params as (
    select
      btrim(coalesce(query_text, '')) as q,
      lower(unaccent(btrim(coalesce(query_text, '')))) as q_norm,
      case
        when btrim(coalesce(query_text, '')) = '' then null
        else websearch_to_tsquery('english', unaccent(btrim(query_text)))
      end as tsq,
      least(greatest(coalesce(max_results, 20), 1), 50) as lim
  ),
  scored as (
    select
      p.id,
      p.slug,
      p.title,
      p.excerpt,
      p.category_id,
      coalesce(c.name, 'General') as category_name,
      p.status,
      p.sort_order,
      p.featured,
      p.tags,
      p.author,
      p.updated_at,
      pr.q,
      pr.q_norm,
      pr.tsq,
      (
        case when pr.q_norm = '' then 0
        else
          coalesce(ts_rank_cd(p.search_vector, pr.tsq), 0) * 6.0
          + greatest(
              similarity(lower(unaccent(p.title)), pr.q_norm),
              word_similarity(pr.q_norm, lower(unaccent(p.title)))
            ) * 8.0
          + greatest(
              similarity(lower(unaccent(replace(p.slug, '-', ' '))), pr.q_norm),
              word_similarity(pr.q_norm, lower(unaccent(replace(p.slug, '-', ' '))))
            ) * 4.5
          + greatest(
              similarity(lower(unaccent(p.tags_text)), pr.q_norm),
              word_similarity(pr.q_norm, lower(unaccent(p.tags_text)))
            ) * 5.0
          + greatest(
              similarity(lower(unaccent(p.excerpt)), pr.q_norm),
              word_similarity(pr.q_norm, lower(unaccent(p.excerpt)))
            ) * 3.0
          + word_similarity(pr.q_norm, lower(unaccent(p.content))) * 2.5
          + case when lower(p.title) like pr.q_norm || '%' then 4.0 else 0 end
          + case when lower(p.title) like '%' || pr.q_norm || '%' then 2.5 else 0 end
        end
      )::double precision as calc_score,
      case
        when pr.q_norm = '' then 'browse'
        when lower(p.title) like '%' || pr.q_norm || '%'
          or word_similarity(pr.q_norm, lower(unaccent(p.title))) >= 0.45 then 'title'
        when lower(p.tags_text) like '%' || pr.q_norm || '%'
          or word_similarity(pr.q_norm, lower(unaccent(p.tags_text))) >= 0.45 then 'tag'
        when pr.tsq is not null and p.search_vector @@ pr.tsq then 'fulltext'
        else 'trigram'
      end as calc_source,
      case
        when pr.q_norm = '' or pr.tsq is null then p.excerpt
        else coalesce(
          nullif(
            ts_headline(
              'english',
              p.content,
              pr.tsq,
              'MaxWords=28, MinWords=10, ShortWord=2, HighlightAll=false, MaxFragments=1, StartSel=, StopSel='
            ),
            ''
          ),
          p.excerpt
        )
      end as calc_snippet
    from public.doc_posts p
    left join public.doc_categories c on c.id = p.category_id
    cross join params pr
    where
      (include_unpublished or p.status = 'published')
      and (filter_category is null or filter_category = '' or p.category_id = filter_category)
      and (filter_tag is null or filter_tag = '' or lower(filter_tag) = any(select lower(t) from unaccent(array_to_string(p.tags, ',')) u, lateral unnest(string_to_array(u, ',')) t))
      and (
        pr.q_norm = ''
        or (pr.tsq is not null and p.search_vector @@ pr.tsq)
        or lower(p.title) % pr.q_norm
        or word_similarity(pr.q_norm, lower(unaccent(p.title))) >= 0.30
        or word_similarity(pr.q_norm, lower(unaccent(p.tags_text))) >= 0.30
        or word_similarity(pr.q_norm, lower(unaccent(p.excerpt))) >= 0.30
        or word_similarity(pr.q_norm, lower(unaccent(p.content))) >= 0.32
        or lower(p.title) like '%' || pr.q_norm || '%'
        or lower(p.slug) like '%' || pr.q_norm || '%'
        or lower(p.tags_text) like '%' || pr.q_norm || '%'
        or lower(p.content) like '%' || pr.q_norm || '%'
      )
  )
  select
    s.id,
    s.slug,
    s.title,
    s.excerpt,
    s.category_id,
    s.category_name,
    s.status,
    s.sort_order,
    s.featured,
    s.tags,
    s.author,
    s.updated_at,
    round(s.calc_score::numeric, 3)::double precision as score,
    s.calc_source as match_source,
    s.calc_snippet as snippet
  from scored s
  order by
    case when (select q_norm from params) = '' then 0 else -s.calc_score end asc,
    s.featured desc,
    s.sort_order asc,
    s.updated_at desc
  limit (select lim from params);
$$;

-- 14. Row Level Security (RLS) ------------------------------------------------
alter table public.user_profiles enable row level security;
alter table public.doc_categories enable row level security;
alter table public.doc_posts enable row level security;
alter table public.doc_revisions enable row level security;
alter table public.doc_feedback enable row level security;
alter table public.user_bookmarks enable row level security;
alter table public.site_config enable row level security;
alter table public.audit_events enable row level security;

-- Helper: check if the current Supabase Auth user is an admin
create or replace function public.is_lumina_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.user_profiles
    where auth_uid = auth.uid() and access_role = 'admin'
  );
$$;

-- Public read policies (published docs, categories, site config, feedback totals)
drop policy if exists "categories_public_read" on public.doc_categories;
create policy "categories_public_read" on public.doc_categories
  for select using (true);

drop policy if exists "categories_admin_write" on public.doc_categories;
create policy "categories_admin_write" on public.doc_categories
  for all using (public.is_lumina_admin()) with check (public.is_lumina_admin());

drop policy if exists "posts_read_published_or_admin" on public.doc_posts;
create policy "posts_read_published_or_admin" on public.doc_posts
  for select using (status = 'published' or public.is_lumina_admin());

drop policy if exists "posts_admin_write" on public.doc_posts;
create policy "posts_admin_write" on public.doc_posts
  for all using (public.is_lumina_admin()) with check (public.is_lumina_admin());

drop policy if exists "revisions_admin_only" on public.doc_revisions;
create policy "revisions_admin_only" on public.doc_revisions
  for all using (public.is_lumina_admin()) with check (public.is_lumina_admin());

drop policy if exists "feedback_public_read" on public.doc_feedback;
create policy "feedback_public_read" on public.doc_feedback
  for select using (true);

drop policy if exists "feedback_admin_manage" on public.doc_feedback;
create policy "feedback_admin_manage" on public.doc_feedback
  for all using (public.is_lumina_admin()) with check (public.is_lumina_admin());

drop policy if exists "site_config_public_read" on public.site_config;
create policy "site_config_public_read" on public.site_config
  for select using (true);

drop policy if exists "site_config_admin_write" on public.site_config;
create policy "site_config_admin_write" on public.site_config
  for all using (public.is_lumina_admin()) with check (public.is_lumina_admin());

-- User profile & bookmarks: self-scoped or admin
drop policy if exists "profiles_read_own_or_admin" on public.user_profiles;
create policy "profiles_read_own_or_admin" on public.user_profiles
  for select using (auth_uid = auth.uid() or public.is_lumina_admin());

drop policy if exists "profiles_update_own" on public.user_profiles;
create policy "profiles_update_own" on public.user_profiles
  for update using (auth_uid = auth.uid())
  with check (
    auth_uid = auth.uid()
    and access_role = (select access_role from public.user_profiles where auth_uid = auth.uid())
  );

drop policy if exists "profiles_admin_manage" on public.user_profiles;
create policy "profiles_admin_manage" on public.user_profiles
  for all using (public.is_lumina_admin()) with check (public.is_lumina_admin());

drop policy if exists "bookmarks_own_all" on public.user_bookmarks;
create policy "bookmarks_own_all" on public.user_bookmarks
  for all
  using (
    exists (
      select 1 from public.user_profiles up
      where up.id = user_bookmarks.user_id and up.auth_uid = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.user_profiles up
      where up.id = user_bookmarks.user_id and up.auth_uid = auth.uid()
    )
  );

-- Audit log: admins only
drop policy if exists "audit_admin_only" on public.audit_events;
create policy "audit_admin_only" on public.audit_events
  for all using (public.is_lumina_admin()) with check (public.is_lumina_admin());

-- 15. Starter seed data (idempotent) ------------------------------------------
insert into public.site_config (id, site_name, tagline, repo_url, license, admin_name, default_export_theme)
values (
  1,
  'Lumina Documentation',
  'Local-first workspace documentation for Saboor-Hamedi/lumina.',
  'https://github.com/Saboor-Hamedi/lumina',
  'MIT',
  'Workspace Admin',
  'dark'
)
on conflict (id) do nothing;

insert into public.doc_categories (id, name, description, sort_order)
values
  ('getting-started', 'Getting Started', 'Install, configure, and launch your first Lumina workspace.', 1),
  ('core-features', 'Core Features', 'Knowledge graph, Markdown engine, and custom dropdown UI.', 2),
  ('localization', 'Languages & RTL', '28 built-in languages with instant right-to-left layout support.', 3),
  ('architecture', 'Architecture', 'Tauri 2.0 shell, Rust backend commands, and local-first storage.', 4),
  ('reference', 'Reference', 'Keyboard shortcuts, configuration keys, and export formats.', 5)
on conflict (id) do nothing;
