import { redirect } from "next/navigation";
import { getAuthenticatedViewer, hasAcceptedTerms } from "@/lib/auth";
import { TERMS_VERSION } from "@/lib/authentication/terms";
import { Button } from "@/components/ui/button";
import { acceptTermsAction } from "./actions";

export const metadata = { title: "Uslovi korišćenja i politika privatnosti" };

export default async function TermsPage({ searchParams }: { searchParams: Promise<{ greska?: string }> }) {
  const viewer = await getAuthenticatedViewer();
  if (!viewer) redirect("/prijava");
  if (viewer.role === "coach") redirect("/trener");
  if (!viewer.client) redirect("/bez-pristupa");
  if (await hasAcceptedTerms()) redirect("/klijent");

  const { greska } = await searchParams;
  return (
    <div className="grid gap-4">
      <h1 className="text-xl font-bold">Uslovi korišćenja i politika privatnosti</h1>
      <p className="rounded-lg bg-subtle p-3 text-sm text-ink-2">Nacrt za pravnu proveru. Namenjeno sintetičkim nalozima tokom razvoja.</p>
      <section className="grid gap-2 text-sm text-ink-2">
        <h2 className="font-bold text-ink">Uslovi korišćenja</h2>
        <p>Aplikacija služi za plan treninga i ishrane, upis aktivnosti i nedeljne izveštaje. Pristup je ličan i aktivira se pozivnicom.</p>
        <h2 className="font-bold text-ink">Politika privatnosti</h2>
        <p>Anđela i Natalija imaju pristup podacima koje unesete radi vođenja treninga i ishrane. Obe vide evidenciju treninga i obroka, zdravstvene odgovore, informacije o ciklusu i fotografije koje podelite. Oba trenerska naloga koriste potvrdu u dva koraka.</p>
      </section>
      <form action={acceptTermsAction} className="grid gap-3">
        <input type="hidden" name="version" value={TERMS_VERSION} />
        <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
          <input name="accept" type="checkbox" className="size-5 shrink-0 accent-accent" required />
          Prihvatam uslove korišćenja i politiku privatnosti.
        </label>
        {greska && <p role="alert" className="text-sm text-danger">Prihvatanje nije sačuvano. Pokušajte ponovo.</p>}
        <Button type="submit">Prihvati i nastavi</Button>
      </form>
      <form action="/auth/odjava" method="post">
        <button type="submit" className="min-h-11 text-sm font-semibold text-accent">Odjavi se</button>
      </form>
    </div>
  );
}
