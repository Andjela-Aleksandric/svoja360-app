import { t } from "@/lib/i18n/sr";
import { LogoMark } from "@/components/brand/logo";
import { HashSessionHandler } from "./hash-session";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="sadrzaj" className="grid min-h-dvh place-items-center px-5 py-10 safe-top">
      <HashSessionHandler />
      <div className="w-full max-w-[400px]">
        <div className="mb-9 flex animate-rise flex-col items-center gap-4 text-center">
          <LogoMark size={110} />
          <div className="text-gold font-display text-[34px] font-light leading-none tracking-[0.24em] pl-[0.24em]">NA FITNESS</div>
          <div className="text-gold font-display text-[12px] tracking-[0.42em] pl-[0.42em] uppercase opacity-90">Natalija i Anđela</div>
          <div className="h-px w-28 bg-[linear-gradient(90deg,transparent,#c9967e,transparent)]" />
          <p className="text-[12px] tracking-[0.3em] uppercase text-muted">Snaga. Zdravlje. Progres.</p>
        </div>
        <div className="animate-rise rounded-[24px] border border-line bg-surface/80 p-6 backdrop-blur shadow-[0_0_0_1px_rgba(201,150,126,.12)] shadow-[var(--shadow-card)] [animation-delay:80ms] sm:p-8">{children}</div>
      </div>
    </main>
  );
}
