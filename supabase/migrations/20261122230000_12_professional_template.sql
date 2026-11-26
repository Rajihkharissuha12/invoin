-- Migration 12: superseded.
--
-- Previously added two business templates ('professional', 'boutique') that
-- used a richer Mustache contract than the rest of the seed. Migration 08 has
-- since been rewritten to seed all 10 corporate-grade templates with that same
-- contract, so this migration is now a no-op. The 'professional' slug is
-- removed if it still exists; the 'boutique' slug is kept (it is one of the 10
-- seeded by migration 08 and is updated in place by that migration).
--
-- Keep this file as a sequence marker so already-applied databases do not try
-- to re-run the superseded block.

begin;

-- Deactivate first (safe when invoices still reference its version rows), then
-- delete if nothing references it.
update public.invoice_templates
   set is_active = false, sort_order = sort_order + 10000
 where slug = 'professional';

delete from public.invoice_templates t
 where t.slug = 'professional'
   and not exists (
     select 1 from public.invoice_template_versions v
     join public.invoices i on i.template_version_id = v.id
     where v.template_id = t.id
   );

commit;
