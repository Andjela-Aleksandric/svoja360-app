import Link from "next/link";
import { Apple, ArrowRight, BookOpen, Carrot, Dumbbell, Footprints } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { coachProgramSections } from "@/components/shell/nav-config";
import { t } from "@/lib/i18n/sr";

export const metadata = { title: t.nav.coach.programs };

const icons = { dumbbell: Dumbbell, running: Footprints, apple: Apple, library: BookOpen, carrot: Carrot };

export default function CoachProgramsPage() {
  return (
    <>
      <PageHeader title={t.nav.coach.programs} />
      <div className="grid gap-3 sm:grid-cols-2">
        {coachProgramSections.map(({ href, label, icon }) => {
          const Icon = icons[icon];
          return (
            <Link key={href} href={href} className="flex min-h-16 items-center gap-3 rounded-[16px] border border-line bg-surface px-4 font-semibold hover:border-line-strong">
              <Icon className="size-5 shrink-0 text-accent" />
              <span className="flex-1">{label}</span>
              <ArrowRight className="size-4 shrink-0 text-muted" />
            </Link>
          );
        })}
      </div>
    </>
  );
}
