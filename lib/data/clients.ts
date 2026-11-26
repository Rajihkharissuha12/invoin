import "server-only";
import { createClient } from "@/lib/supabase/server";
import { escapePgrstLikeTerm } from "@/lib/pgrst-escape";
import type { ClientRow } from "./types";

export async function listClients(q?: string): Promise<ClientRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("clients")
    .select("id,name,whatsapp,notes,invoices(id)")
    .order("name", { ascending: true });

  if (q && q.trim()) {
    const term = escapePgrstLikeTerm(q);
    if (term) {
      query = query.or(`name.ilike.%${term}%,whatsapp.ilike.%${term}%`);
    }
  }

  const { data, error } = await query;
  if (error) throw error;

  type DbClient = {
    id: string;
    name: string;
    whatsapp: string | null;
    notes: string | null;
    invoices: { id: string }[] | null;
  };

  return (data ?? []).map((c: DbClient) => ({
    id: c.id,
    name: c.name,
    whatsapp: c.whatsapp,
    notes: c.notes,
    invoice_count: c.invoices?.length ?? 0,
  }));
}
