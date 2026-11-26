-- Migration 07: Invoice templates
--  * New tables: invoice_templates, invoice_template_versions
--  * Alter companies (drop layout, add default_template_id)
--  * Alter invoices (template_version_id, layout_config, finalized_at, revision_of)
--  * Lock-after-publish, template-guard, freeze-on-export triggers
--  * RLS helpers in `private` (recursion-safe)
--  * Tighten private-schema EXECUTE grants per spec (keep triggers working by
--    converting the trigger functions that call private.* into SECURITY DEFINER)

begin;

-- ============================================================================
-- Tables
-- ============================================================================
create table public.invoice_templates (
  id              uuid primary key default gen_random_uuid(),
  slug            text not null,
  name            text not null,
  description     text,
  thumbnail_path  text,
  is_active       boolean not null default true,
  sort_order      int not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint invoice_templates_slug_unique     unique (slug),
  constraint invoice_templates_slug_pattern    check (slug ~ '^[a-z0-9-]{3,60}$'),
  constraint invoice_templates_name_len        check (char_length(name) between 1 and 100),
  constraint invoice_templates_description_len check (description is null or char_length(description) <= 300)
);
create index invoice_templates_active_sort_idx on public.invoice_templates (is_active, sort_order, created_at);

create table public.invoice_template_versions (
  id              uuid primary key default gen_random_uuid(),
  template_id     uuid not null references public.invoice_templates (id) on delete cascade,
  version         int  not null,
  html            text not null,
  css             text not null default '',
  config_schema   jsonb not null default '{}'::jsonb,
  default_config  jsonb not null default '{}'::jsonb,
  schema_version  int  not null default 1,
  is_published    boolean not null default false,
  created_at      timestamptz not null default now(),
  constraint invoice_template_versions_version_pos check (version > 0),
  constraint invoice_template_versions_html_len    check (char_length(html) <= 100000),
  constraint invoice_template_versions_css_len     check (char_length(css)  <= 50000),
  constraint invoice_template_versions_cfg_is_obj  check (jsonb_typeof(config_schema)  = 'object'),
  constraint invoice_template_versions_dflt_is_obj check (jsonb_typeof(default_config) = 'object'),
  constraint invoice_template_versions_unique      unique (template_id, version)
);
create index invoice_template_versions_template_version_desc_idx
  on public.invoice_template_versions (template_id, version desc);

-- ============================================================================
-- Alter companies
-- ============================================================================
alter table public.companies drop column if exists layout;
alter table public.companies add column default_template_id uuid
  references public.invoice_templates (id) on delete set null;

-- ============================================================================
-- Alter invoices
-- ============================================================================
alter table public.invoices
  add column template_version_id uuid references public.invoice_template_versions (id) on delete restrict,
  add column layout_config jsonb not null default '{}'::jsonb,
  add column finalized_at   timestamptz,
  add column revision_of    uuid references public.invoices (id) on delete set null;

alter table public.invoices
  add constraint invoices_layout_config_is_object check (jsonb_typeof(layout_config) = 'object'),
  add constraint invoices_layout_config_size      check (octet_length(layout_config::text) <= 8192);

create index invoices_template_version_idx on public.invoices (template_version_id);
create index invoices_revision_of_idx      on public.invoices (revision_of);

-- ============================================================================
-- Harden existing trigger functions that call private.* so that revoking
-- EXECUTE from `authenticated` (per spec) does not break them.
-- Convert to SECURITY DEFINER with set search_path = '' and full-qualified names.
-- ============================================================================
create or replace function private.enforce_row_limit_companies()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.companies where user_id = new.user_id) >= private.config_companies_max() then
    raise exception 'companies limit (%) reached for user', private.config_companies_max() using errcode = '23514';
  end if;
  return new;
end; $$;

create or replace function private.enforce_row_limit_clients()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.clients where user_id = new.user_id) >= private.config_clients_max() then
    raise exception 'clients limit (%) reached for user', private.config_clients_max() using errcode = '23514';
  end if;
  return new;
end; $$;

create or replace function private.enforce_row_limit_rate_card_items()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.rate_card_items where user_id = new.user_id) >= private.config_rate_card_items_max() then
    raise exception 'rate_card_items limit (%) reached for user', private.config_rate_card_items_max() using errcode = '23514';
  end if;
  return new;
end; $$;

create or replace function private.enforce_row_limit_invoice_items()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.invoice_items where invoice_id = new.invoice_id) >= private.config_invoice_items_max() then
    raise exception 'invoice_items limit (%) reached for invoice', private.config_invoice_items_max() using errcode = '23514';
  end if;
  return new;
end; $$;

create or replace function private.invoice_items_after_change()
returns trigger language plpgsql security definer set search_path = '' as $$
declare v_invoice_id uuid;
begin
  v_invoice_id := coalesce(new.invoice_id, old.invoice_id);
  perform private.recompute_invoice_totals(v_invoice_id);
  return null;
end; $$;

-- Replace invoices_before_insert: stop snapshotting the company at creation.
-- Company snapshot is now taken at freeze time, per spec goal #3.
create or replace function private.invoices_before_insert()
returns trigger language plpgsql set search_path = '' as $$
declare
  v_prefix text;
  v_num    int;
begin
  if new.number is null then
    update public.companies
       set next_number = next_number + 1
     where id = new.company_id and user_id = new.user_id
    returning invoice_prefix, next_number - 1 into v_prefix, v_num;
    if v_num is null then
      raise exception 'company not found or not owned by user' using errcode = 'P0002';
    end if;
    new.number := v_prefix || lpad(v_num::text, 4, '0');
  end if;
  return new;
end; $$;

-- ============================================================================
-- New trigger: lock_published_version
-- ============================================================================
create function private.lock_published_version()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.is_published then
    if new.html is distinct from old.html
      or new.css is distinct from old.css
      or new.config_schema is distinct from old.config_schema
      or new.default_config is distinct from old.default_config
      or new.version is distinct from old.version
      or new.template_id is distinct from old.template_id
    then
      raise exception 'template version is published; create a new version instead' using errcode = '55000';
    end if;
    if not new.is_published then
      raise exception 'cannot unpublish a published version; create a new version instead' using errcode = '55000';
    end if;
  end if;
  return new;
end;
$$;

create trigger trg_lock_published_version
  before update on public.invoice_template_versions
  for each row execute function private.lock_published_version();

-- ============================================================================
-- New trigger: invoice_template_guard (BEFORE INSERT OR UPDATE on invoices)
-- ============================================================================
create function private.invoice_template_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_version_id uuid;
  v_published  boolean;
  v_active     boolean;
begin
  if TG_OP = 'INSERT' then
    -- Auto-pick version if none supplied
    if new.template_version_id is null then
      -- 1) company's default template, latest published
      select v.id into v_version_id
        from public.companies c
        join public.invoice_template_versions v on v.template_id = c.default_template_id
        join public.invoice_templates t on t.id = v.template_id
       where c.id = new.company_id and v.is_published and t.is_active
       order by v.version desc
       limit 1;

      -- 2) fallback: first active template (sort_order, created_at), latest published
      if v_version_id is null then
        select v.id into v_version_id
          from public.invoice_templates t
          join public.invoice_template_versions v on v.template_id = t.id
         where t.is_active and v.is_published
         order by t.sort_order asc, t.created_at asc, v.version desc
         limit 1;
      end if;

      new.template_version_id := v_version_id;
    end if;

    if new.template_version_id is null then
      raise exception 'no published active invoice template available' using errcode = '23502';
    end if;

    -- Validate chosen version
    select v.is_published, t.is_active
      into v_published, v_active
      from public.invoice_template_versions v
      join public.invoice_templates t on t.id = v.template_id
     where v.id = new.template_version_id;
    if v_published is null then
      raise exception 'template version % not found', new.template_version_id using errcode = 'P0002';
    end if;
    if not v_published then
      raise exception 'template version is not published' using errcode = '23514';
    end if;
    if not v_active then
      raise exception 'template is not active' using errcode = '23514';
    end if;

  elsif TG_OP = 'UPDATE' then
    -- Finalized invoices cannot change template or layout_config
    if old.finalized_at is not null then
      if new.template_version_id is distinct from old.template_version_id then
        raise exception 'invoice is finalized; template_version_id cannot be changed' using errcode = '55000';
      end if;
      if new.layout_config is distinct from old.layout_config then
        raise exception 'invoice is finalized; layout_config cannot be changed' using errcode = '55000';
      end if;
    end if;

    -- When template changes on a non-final invoice: must be published + active
    if new.template_version_id is distinct from old.template_version_id then
      if new.template_version_id is null then
        raise exception 'template_version_id cannot be nulled' using errcode = '23502';
      end if;
      select v.is_published, t.is_active
        into v_published, v_active
        from public.invoice_template_versions v
        join public.invoice_templates t on t.id = v.template_id
       where v.id = new.template_version_id;
      if v_published is null then
        raise exception 'template version % not found', new.template_version_id using errcode = 'P0002';
      end if;
      if not v_published then
        raise exception 'template version is not published' using errcode = '23514';
      end if;
      if not v_active then
        raise exception 'template is not active' using errcode = '23514';
      end if;
    end if;
  end if;

  return new;
end;
$$;

create trigger trg_invoices_template_guard
  before insert or update on public.invoices
  for each row execute function private.invoice_template_guard();

-- ============================================================================
-- New trigger: freeze_invoice_on_export (AFTER INSERT on invoice_exports)
--   Sets finalized_at + company_snapshot (if not already set) for the invoice
--   referenced by the new export row. Runs only for invoices that are not
--   already final.
-- ============================================================================
create function private.freeze_invoice_on_export()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.invoices i
     set finalized_at = coalesce(i.finalized_at, now()),
         company_snapshot = coalesce(
           i.company_snapshot,
           (select to_jsonb(c) - 'user_id' - 'created_at' - 'updated_at'
              from public.companies c where c.id = i.company_id)
         )
   where i.id = new.invoice_id and i.finalized_at is null;
  return null;
end;
$$;

create trigger trg_freeze_invoice_on_export
  after insert on public.invoice_exports
  for each row execute function private.freeze_invoice_on_export();

-- ============================================================================
-- Recursion-safe RLS helpers
-- ============================================================================
create function private.template_is_active(p_template_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.invoice_templates where id = p_template_id and is_active
  );
$$;

create function private.user_uses_template_version(p_version_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.invoices
    where template_version_id = p_version_id and user_id = auth.uid()
  );
$$;

create function private.user_uses_template(p_template_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.invoices i
    join public.invoice_template_versions v on v.id = i.template_version_id
    where v.template_id = p_template_id and i.user_id = auth.uid()
  );
$$;

-- ============================================================================
-- RLS + grants on new tables
-- ============================================================================
alter table public.invoice_templates         enable row level security;
alter table public.invoice_template_versions enable row level security;
alter table public.invoice_templates         force  row level security;
alter table public.invoice_template_versions force  row level security;

revoke all on public.invoice_templates         from anon, public;
revoke all on public.invoice_template_versions from anon, public;
grant select on public.invoice_templates         to authenticated;
grant select on public.invoice_template_versions to authenticated;

create policy "invoice_templates_select"
  on public.invoice_templates for select to authenticated
  using (is_active or private.user_uses_template(id));

create policy "invoice_template_versions_select"
  on public.invoice_template_versions for select to authenticated
  using (
    (is_published and private.template_is_active(template_id))
    or private.user_uses_template_version(id)
  );

-- Updated-at trigger on invoice_templates (invoice_template_versions is append-only)
create trigger trg_invoice_templates_updated_at
  before update on public.invoice_templates
  for each row execute function private.set_updated_at();

-- ============================================================================
-- Tighten private-schema EXECUTE grants
--   Only the three recursion-safe RLS helpers are executable by authenticated.
--   Trigger functions that call other private.* functions were converted to
--   SECURITY DEFINER above, so they no longer need authenticated's EXECUTE.
-- ============================================================================
revoke all on all functions in schema private from public, anon, authenticated;

grant execute on function private.template_is_active(uuid)          to authenticated;
grant execute on function private.user_uses_template_version(uuid)  to authenticated;
grant execute on function private.user_uses_template(uuid)          to authenticated;

-- (schema USAGE for authenticated was granted in migration 03 and is retained)

-- Side effect of the revoke above: public.get_invoice_quota() was downgraded
-- to SECURITY INVOKER in migration 06 and relies on private.config_invoice_quota()
-- being executable by the caller. Restore it to SECURITY DEFINER so it still
-- works for authenticated after we stripped EXECUTE from the private schema.
-- The function remains spec-compliant (search_path = '', validates auth.uid()).
alter function public.get_invoice_quota() security definer;

-- ============================================================================
-- Seed one default active template so the guard has something to pick for the
-- first invoice. Admin can edit or disable it later.
-- ============================================================================
with t as (
  insert into public.invoice_templates (slug, name, description, is_active, sort_order)
  values ('simple', 'Simple', 'Default built-in invoice template', true, 0)
  returning id
)
insert into public.invoice_template_versions
  (template_id, version, html, css, config_schema, default_config, is_published)
select t.id, 1,
  '<article class="invoice"><h1>INVOICE</h1><div data-field="number"></div></article>',
  '.invoice{font-family:system-ui}',
  '{"fields":{"accent_color":{"type":"color","default":"#111"}}}'::jsonb,
  '{"accent_color":"#111"}'::jsonb,
  true
from t;

commit;
