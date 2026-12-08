import Link from "next/link";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
import { loginOtpType, safeAuthRedirect } from "@/lib/authentication/redirect";
import { t } from "@/lib/i18n/sr";

export const dynamic = "force-dynamic";
export const metadata = { title: "Potvrdi prijavu", referrer: "no-referrer" };

export default async function ConfirmLoginPage({ searchParams }: {
  searchParams: Promise<{ token_hash?: string; type?: string; next?: string }>;
}) {
  const { token_hash, type, next } = await searchParams;
  const tokenType = loginOtpType(type);
  if (!tokenType || !token_hash || token_hash.length > 256) redirect("/prijava?greska=link");

  return (
    <form action="/auth/confirm" method="post" className="grid gap-4">
      <h1 className="text-xl font-extrabold">{t.auth.confirmLogin}</h1>
      <input type="hidden" name="token_hash" value={token_hash} />
      <input type="hidden" name="type" value={tokenType} />
      <input type="hidden" name="next" value={safeAuthRedirect(next)} />
      <Button type="submit" size="lg">{t.auth.confirmLogin}</Button>
      <Link className="py-2 text-center text-sm font-semibold text-accent" href="/prijava?kod=1">{t.auth.haveEmailCode}</Link>
    </form>
  );
}
