"use server";

import { redirect } from "next/navigation";
import { getAuthenticatedViewer } from "@/lib/auth";
import { TERMS_VERSION } from "@/lib/authentication/terms";
import { createClient } from "@/lib/supabase/server";

export async function acceptTermsAction(form: FormData) {
  const viewer = await getAuthenticatedViewer();
  if (!viewer || viewer.role !== "client" || !viewer.client) redirect("/prijava");
  if (form.get("accept") !== "on" || form.get("version") !== TERMS_VERSION) redirect("/uslovi?greska=1");

  const supabase = await createClient();
  const { error } = await supabase.rpc("accept_client_terms", { p_version: TERMS_VERSION });
  if (error) redirect("/uslovi?greska=1");
  redirect("/klijent");
}
