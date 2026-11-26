import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import WizardClient, { type WizardBootstrap } from "./WizardClient";

export const metadata: Metadata = { title: "Edit invoice" };
export const instant = false;

export default async function EditInvoicePage({
  params,
  searchParams,
}: PageProps<"/invoices/[id]/edit">) {
  await connection();
  const { id } = await params;
  const sp = await searchParams;
  const stepRaw = typeof sp.step === "string" ? parseInt(sp.step, 10) : 1;
  // Wizard has 5 steps (Siapa, Item, Rincian, Tampilan, Pratinjau). Step 5 is
  // the share/send surface deep-linked from /invoices/[id]/send.
  const step = Math.min(5, Math.max(1, Number.isFinite(stepRaw) ? stepRaw : 1));

  const supabase = await createClient();

  const [inv, items, companies, clients, templates] = await Promise.all([
    supabase
      .from("invoices")
      .select(
        "id,company_id,client_id,issue_date,due_date,number,notes,payment_terms,tax_enabled,tax_rate,discount_type,discount_value,dp_percent,subtotal,discount_amount,tax_amount,total,layout_config,template_version_id,finalized_at,status",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase
      .from("invoice_items")
      .select("id,position,name,platform,quantity,unit_price,discount_value")
      .eq("invoice_id", id)
      .order("position", { ascending: true }),
    supabase.from("companies").select("id,name,invoice_prefix,next_number").order("created_at"),
    supabase.from("clients").select("id,name,whatsapp").order("name"),
    supabase
      .from("invoice_template_versions")
      .select(
        "id,version,html,css,default_config,config_schema,invoice_templates!inner(id,slug,name,is_active,sort_order)",
      )
      .eq("is_published", true),
  ]);

  if (inv.error || !inv.data) notFound();
  if (inv.data.finalized_at && step !== 5) {
    // Finalized invoices are read-only — edits are rejected server-side.
    // Step 5 (Pratinjau) is share-only, so we allow it so "Kirim ulang"
    // can re-open the share surface. Any other step → bounce to detail.
    const { redirect } = await import("next/navigation");
    redirect(`/invoices/${id}`);
  }

  const templateList = (templates.data ?? [])
    .map((v) => {
      const t = (v.invoice_templates as unknown) as {
        id: string;
        slug: string;
        name: string;
        is_active: boolean;
        sort_order: number;
      } | null;
      if (!t || !t.is_active) return null;
      return {
        version_id: v.id,
        version: v.version,
        slug: t.slug,
        name: t.name,
        sort_order: t.sort_order,
        html: v.html as string,
        css: v.css as string,
        default_config: (v.default_config ?? {}) as Record<string, unknown>,
        config_schema: (v.config_schema ?? {}) as Record<string, unknown>,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => a.sort_order - b.sort_order || b.version - a.version)
    .filter((t, i, arr) => arr.findIndex((o) => o.slug === t.slug) === i);

  // Full company + client for the preview context
  const [companyFull, clientFull] = await Promise.all([
    supabase
      .from("companies")
      .select("name,address,npwp,bank_account,invoice_prefix,social_handles,logo_path,qris_path,signature_path,wa_template")
      .eq("id", inv.data.company_id)
      .maybeSingle(),
    supabase
      .from("clients")
      .select("name,whatsapp,notes")
      .eq("id", inv.data.client_id)
      .maybeSingle(),
  ]);

  const bootstrap: WizardBootstrap = {
    step,
    invoice: {
      id: inv.data.id,
      company_id: inv.data.company_id,
      client_id: inv.data.client_id,
      issue_date: inv.data.issue_date,
      due_date: inv.data.due_date,
      number: inv.data.number,
      notes: inv.data.notes,
      payment_terms: inv.data.payment_terms,
      tax_enabled: inv.data.tax_enabled,
      tax_rate: Number(inv.data.tax_rate),
      discount_type: inv.data.discount_type,
      discount_value: Number(inv.data.discount_value),
      dp_percent: Number(inv.data.dp_percent),
      subtotal: Number(inv.data.subtotal),
      discount_amount: Number(inv.data.discount_amount),
      tax_amount: Number(inv.data.tax_amount),
      total: Number(inv.data.total),
      layout_config: (inv.data.layout_config ?? {}) as Record<string, unknown>,
      template_version_id: inv.data.template_version_id,
    },
    items: (items.data ?? []).map((it) => ({
      id: it.id,
      position: it.position,
      name: it.name,
      platform: it.platform,
      quantity: Number(it.quantity),
      unit_price: Number(it.unit_price),
      discount_value: Number(it.discount_value),
    })),
    companies: (companies.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      invoice_prefix: c.invoice_prefix,
      next_number: c.next_number,
    })),
    clients: (clients.data ?? []).map((c) => ({
      id: c.id,
      name: c.name,
      whatsapp: c.whatsapp,
    })),
    templates: templateList,
    currentCompany: companyFull.data
      ? {
          name: companyFull.data.name,
          address: companyFull.data.address,
          npwp: companyFull.data.npwp,
          bank_account: companyFull.data.bank_account,
          invoice_prefix: companyFull.data.invoice_prefix,
          social_handles: (companyFull.data.social_handles ?? {}) as Record<string, string>,
          logo_path: companyFull.data.logo_path,
          qris_path: companyFull.data.qris_path,
          signature_path: companyFull.data.signature_path,
          wa_template: companyFull.data.wa_template ?? null,
        }
      : null,
    currentClient: clientFull.data
      ? {
          name: clientFull.data.name,
          whatsapp: clientFull.data.whatsapp,
          notes: clientFull.data.notes,
        }
      : null,
  };

  return <WizardClient bootstrap={bootstrap} />;
}
