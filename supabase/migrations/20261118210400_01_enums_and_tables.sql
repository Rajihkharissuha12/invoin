-- Migration 01: Enums and tables
-- iflue invoice app: core schema with constraints and composite-FK same-user enforcement

begin;

-- ============================================================================
-- Enums
-- ============================================================================
create type public.invoice_status       as enum ('draft', 'sent', 'paid');
create type public.export_kind          as enum ('share', 'download', 'preview_final');
create type public.payment_status       as enum ('pending', 'verified', 'rejected');
create type public.subscription_status  as enum ('active', 'expired', 'cancelled');
create type public.discount_type        as enum ('percent', 'amount');

-- ============================================================================
-- profiles  (1:1 with auth.users; profile row created by trigger in migration 02)
-- ============================================================================
create table public.profiles (
  id            uuid primary key references auth.users(id) on delete cascade,
  display_name  text,
  is_admin      boolean not null default false,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint profiles_display_name_len check (display_name is null or char_length(display_name) <= 200)
);

-- ============================================================================
-- companies  (UI label: "Profil bisnis")
-- ============================================================================
create table public.companies (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  name            text not null,
  address         text,
  npwp            text,
  bank_account    text,
  logo_path       text,
  qris_path       text,
  signature_path  text,
  social_handles  jsonb not null default '{}'::jsonb,
  invoice_prefix  text not null default '',
  next_number     int  not null default 1,
  layout          text not null default 'simple',
  layout_config   jsonb not null default '{}'::jsonb,
  wa_template     text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint companies_name_len         check (char_length(name) between 1 and 200),
  constraint companies_address_len      check (address is null or char_length(address) <= 2000),
  constraint companies_npwp_len         check (npwp is null or char_length(npwp) <= 50),
  constraint companies_bank_account_len check (bank_account is null or char_length(bank_account) <= 200),
  constraint companies_prefix_len       check (char_length(invoice_prefix) <= 50),
  constraint companies_next_number_pos  check (next_number >= 1),
  constraint companies_wa_template_len  check (wa_template is null or char_length(wa_template) <= 2000),
  -- same-user-FK anchor
  constraint companies_id_user_unique   unique (id, user_id)
);
create index companies_user_id_created_at_idx on public.companies (user_id, created_at desc);

-- ============================================================================
-- clients
-- ============================================================================
create table public.clients (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  whatsapp    text,
  notes       text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint clients_name_len     check (char_length(name) between 1 and 200),
  constraint clients_notes_len    check (notes is null or char_length(notes) <= 2000),
  constraint clients_whatsapp_fmt check (whatsapp is null or whatsapp ~ '^\+?[0-9]{8,15}$'),
  constraint clients_id_user_unique unique (id, user_id)
);
create index clients_user_id_created_at_idx on public.clients (user_id, created_at desc);

-- ============================================================================
-- rate_card_items
-- ============================================================================
create table public.rate_card_items (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  name           text not null,
  platform       text not null,
  default_price  bigint not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  constraint rate_card_items_name_len      check (char_length(name) between 1 and 200),
  constraint rate_card_items_platform_vals check (platform in ('instagram','tiktok','youtube','lainnya')),
  constraint rate_card_items_price_nonneg  check (default_price >= 0)
);
create index rate_card_items_user_id_created_at_idx on public.rate_card_items (user_id, created_at desc);

-- ============================================================================
-- invoices
--   - composite FK (company_id, user_id) and (client_id, user_id) enforce same owner
--   - number filled by BEFORE INSERT trigger (migration 02) when left NULL
-- ============================================================================
create table public.invoices (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references auth.users(id) on delete cascade,
  company_id        uuid not null,
  client_id         uuid not null,
  number            text,
  issue_date        date not null default (now() at time zone 'Asia/Jakarta')::date,
  due_date          date,
  status            public.invoice_status not null default 'draft',
  tax_enabled       boolean not null default false,
  tax_rate          numeric(5,2) not null default 0,
  discount_type     public.discount_type,
  discount_value    bigint not null default 0,
  dp_percent        numeric(5,2) not null default 0,
  paid_amount       bigint not null default 0,
  notes             text,
  payment_terms     text,
  subtotal          bigint not null default 0,
  discount_amount   bigint not null default 0,
  tax_amount        bigint not null default 0,
  total             bigint not null default 0,
  company_snapshot  jsonb,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint invoices_number_len        check (number is null or char_length(number) between 1 and 100),
  constraint invoices_notes_len         check (notes is null or char_length(notes) <= 2000),
  constraint invoices_payment_terms_len check (payment_terms is null or char_length(payment_terms) <= 2000),
  constraint invoices_tax_rate_range    check (tax_rate between 0 and 100),
  constraint invoices_dp_percent_range  check (dp_percent between 0 and 100),
  constraint invoices_discount_nonneg   check (discount_value >= 0),
  constraint invoices_discount_percent_max check (discount_type <> 'percent' or discount_value between 0 and 100),
  constraint invoices_paid_nonneg       check (paid_amount >= 0),
  constraint invoices_subtotal_nonneg   check (subtotal >= 0),
  constraint invoices_discount_amt_nonneg check (discount_amount >= 0),
  constraint invoices_tax_amt_nonneg    check (tax_amount >= 0),
  constraint invoices_total_nonneg      check (total >= 0),

  -- same-user composite FKs
  constraint invoices_company_fk foreign key (company_id, user_id) references public.companies (id, user_id) on delete restrict,
  constraint invoices_client_fk  foreign key (client_id,  user_id) references public.clients   (id, user_id) on delete restrict,

  -- unique number per company (allows manual + auto numbers to coexist)
  constraint invoices_company_number_unique unique (company_id, number),
  -- same-user-FK anchor for invoice_items
  constraint invoices_id_user_unique unique (id, user_id)
);
create index invoices_user_id_created_at_idx on public.invoices (user_id, created_at desc);
create index invoices_company_id_idx         on public.invoices (company_id);
create index invoices_client_id_idx          on public.invoices (client_id);
create index invoices_status_idx             on public.invoices (user_id, status);

-- ============================================================================
-- invoice_items
--   - cascades with parent invoice
--   - composite FK (invoice_id, user_id) enforces same owner as parent
-- ============================================================================
create table public.invoice_items (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null references auth.users(id) on delete cascade,
  invoice_id      uuid not null,
  position        int  not null default 0,
  name            text not null,
  platform        text,
  quantity        numeric(12,2) not null default 1,
  unit_price      bigint not null default 0,
  discount_value  bigint not null default 0,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  constraint invoice_items_name_len        check (char_length(name) between 1 and 200),
  constraint invoice_items_platform_vals   check (platform is null or platform in ('instagram','tiktok','youtube','lainnya')),
  constraint invoice_items_quantity_nonneg check (quantity >= 0),
  constraint invoice_items_unit_price_nonneg check (unit_price >= 0),
  constraint invoice_items_discount_nonneg   check (discount_value >= 0),
  constraint invoice_items_position_nonneg   check (position >= 0),
  constraint invoice_items_invoice_fk foreign key (invoice_id, user_id) references public.invoices (id, user_id) on delete cascade
);
create index invoice_items_invoice_id_position_idx on public.invoice_items (invoice_id, position);
create index invoice_items_user_id_created_at_idx  on public.invoice_items (user_id, created_at desc);

-- ============================================================================
-- invoice_exports  (SELECT only for user; INSERT via record_invoice_export())
-- ============================================================================
create table public.invoice_exports (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  invoice_id  uuid not null,
  kind        public.export_kind not null,
  created_at  timestamptz not null default now(),
  constraint invoice_exports_invoice_fk foreign key (invoice_id, user_id) references public.invoices (id, user_id) on delete cascade
);
create index invoice_exports_user_id_created_at_idx on public.invoice_exports (user_id, created_at desc);
create index invoice_exports_invoice_id_idx on public.invoice_exports (invoice_id);

-- ============================================================================
-- subscriptions  (SELECT for user; writes service-role only)
-- ============================================================================
create table public.subscriptions (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  feature_key   text not null default 'invoice',
  status        public.subscription_status not null default 'active',
  starts_at     timestamptz not null default now(),
  ends_at       timestamptz not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint subscriptions_feature_len check (char_length(feature_key) between 1 and 100),
  constraint subscriptions_period_ok   check (ends_at > starts_at)
);
create index subscriptions_user_id_feature_idx on public.subscriptions (user_id, feature_key, status, ends_at desc);

-- ============================================================================
-- payments  (user INSERT own pending; admin/service-role UPDATE verify)
-- ============================================================================
create table public.payments (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  feature_key  text not null default 'invoice',
  amount       bigint not null,
  proof_path   text,
  status       public.payment_status not null default 'pending',
  verified_by  uuid references auth.users(id),
  verified_at  timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  constraint payments_amount_nonneg check (amount >= 0),
  constraint payments_feature_len   check (char_length(feature_key) between 1 and 100),
  constraint payments_verify_consistency check (
    (status = 'pending'  and verified_by is null and verified_at is null) or
    (status in ('verified','rejected') and verified_by is not null and verified_at is not null)
  )
);
create index payments_user_id_created_at_idx on public.payments (user_id, created_at desc);
create index payments_status_idx              on public.payments (status);

commit;
