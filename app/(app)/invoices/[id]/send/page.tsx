import { connection } from "next/server";
import { redirect } from "next/navigation";

export const instant = false;

export default async function Page({ params }: PageProps<"/invoices/[id]/send">) {
  await connection();
  const { id } = await params;
  // The send flow now lives at step 5 of the edit wizard.
  redirect(`/invoices/${id}/edit?step=5`);
}
