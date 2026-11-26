-- Migration 03: Row Level Security + per-role grants
-- All user-owned tables: authenticated can touch own rows only; anon has nothing.

begin;

-- ============================================================================
-- Revoke everything we can from anon & public, including future objects
-- ============================================================================
revoke all on all tables     in schema public from anon, public;
revoke all on all sequences  in schema public from anon, public;
revoke execute on all functions in schema public from anon, public;

alter default privileges in schema public revoke all     on tables     from anon, public;
alter default privileges in schema public revoke all     on sequences  from anon, public;
alter default privileges in schema public revoke execute on functions  from anon, public;

-- authenticated keeps usage on schema, but gets per-table grants below
grant usage on schema public to authenticated;
-- triggers in schema public call private.config_*() and other helpers while
-- running as the invoking user; usage on private is required for that lookup.
-- The Data API is not exposed to `private` (Supabase db-schemas config).
grant usage on schema private to authenticated;

-- ============================================================================
-- Enable RLS on every user-owned table
-- ============================================================================
alter table public.profiles         enable row level security;
alter table public.companies        enable row level security;
alter table public.clients          enable row level security;
alter table public.rate_card_items  enable row level security;
alter table public.invoices         enable row level security;
alter table public.invoice_items    enable row level security;
alter table public.invoice_exports  enable row level security;
alter table public.subscriptions    enable row level security;
alter table public.payments         enable row level security;

-- Also force RLS so the owner role doesn't accidentally bypass in triggers
alter table public.profiles         force row level security;
alter table public.companies        force row level security;
alter table public.clients          force row level security;
alter table public.rate_card_items  force row level security;
alter table public.invoices         force row level security;
alter table public.invoice_items    force row level security;
alter table public.invoice_exports  force row level security;
alter table public.subscriptions    force row level security;
alter table public.payments         force row level security;

-- ============================================================================
-- profiles
-- ============================================================================
create policy "profiles_select_own"
  on public.profiles for select to authenticated
  using (id = (select auth.uid()));

create policy "profiles_update_own"
  on public.profiles for update to authenticated
  using      (id = (select auth.uid()))
  with check (id = (select auth.uid()));

grant select, update on public.profiles to authenticated;
-- Prevent direct column write on is_admin (trigger also guards)
revoke update (is_admin) on public.profiles from authenticated;

-- ============================================================================
-- companies
-- ============================================================================
create policy "companies_crud_own"
  on public.companies for all to authenticated
  using      (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.companies to authenticated;

-- ============================================================================
-- clients
-- ============================================================================
create policy "clients_crud_own"
  on public.clients for all to authenticated
  using      (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.clients to authenticated;

-- ============================================================================
-- rate_card_items
-- ============================================================================
create policy "rate_card_items_crud_own"
  on public.rate_card_items for all to authenticated
  using      (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.rate_card_items to authenticated;

-- ============================================================================
-- invoices
--   Composite FKs already ensure company_id & client_id belong to same user.
-- ============================================================================
create policy "invoices_crud_own"
  on public.invoices for all to authenticated
  using      (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.invoices to authenticated;

-- ============================================================================
-- invoice_items
-- ============================================================================
create policy "invoice_items_crud_own"
  on public.invoice_items for all to authenticated
  using      (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert, update, delete on public.invoice_items to authenticated;

-- ============================================================================
-- invoice_exports — SELECT only; writes go through record_invoice_export()
-- ============================================================================
create policy "invoice_exports_select_own"
  on public.invoice_exports for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.invoice_exports to authenticated;

-- ============================================================================
-- subscriptions — SELECT only for user; writes service-role only
-- ============================================================================
create policy "subscriptions_select_own"
  on public.subscriptions for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.subscriptions to authenticated;

-- ============================================================================
-- payments
--   - user: SELECT own, INSERT own as pending (no verified_by/verified_at)
--   - admin: SELECT all, UPDATE all
-- ============================================================================
create policy "payments_select_own"
  on public.payments for select to authenticated
  using (user_id = (select auth.uid()));

create policy "payments_select_admin"
  on public.payments for select to authenticated
  using (public.is_admin());

create policy "payments_insert_own_pending"
  on public.payments for insert to authenticated
  with check (
    user_id     = (select auth.uid())
    and status  = 'pending'
    and verified_by is null
    and verified_at is null
  );

create policy "payments_update_admin"
  on public.payments for update to authenticated
  using      (public.is_admin())
  with check (public.is_admin());

grant select, insert, update on public.payments to authenticated;

-- ============================================================================
-- RPC grants (revoked by default in the sweep above)
-- ============================================================================
grant execute on function public.record_invoice_export(uuid, public.export_kind) to authenticated;
grant execute on function public.get_invoice_quota()                             to authenticated;
-- is_admin() already granted to authenticated in migration 02

commit;
