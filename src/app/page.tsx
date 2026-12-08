import { redirect } from "next/navigation";
import { getAuthenticatedViewer } from "@/lib/auth";

export default async function Home() {
  const v = await getAuthenticatedViewer();
  if (!v) redirect("/prijava");
  redirect(v.role === "coach" ? "/trener" : "/klijent");
}
