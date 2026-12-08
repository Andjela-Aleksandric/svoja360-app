import { redirect } from "next/navigation";
import { getAuthenticatedViewer, hasCoachAssurance } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MfaForm } from "./mfa-form";

export const metadata = { title: "Potvrda u dva koraka" };

export default async function MfaPage() {
  const viewer = await getAuthenticatedViewer();
  if (!viewer) redirect("/prijava");
  if (viewer.role !== "coach") redirect("/klijent");
  if (await hasCoachAssurance()) redirect("/trener");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.mfa.listFactors();
  return <MfaForm factorId={data?.totp[0]?.id ?? null} factorListFailed={!!error} />;
}
