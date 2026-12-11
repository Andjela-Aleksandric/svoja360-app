import { cn } from "@/lib/utils/cn";

const RATIO = 900 / 351;

/** The 180 script mark. The PNG is only an alpha mask, so the colour follows the theme accent. */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  const height = size * 0.9;
  return (
    <span
      aria-hidden
      className={cn("logo-ring inline-block shrink-0 bg-accent transition-transform duration-700 ease-[cubic-bezier(.2,.7,.2,1)]", className)}
      style={{
        width: height * RATIO,
        height,
        maskImage: "url(/brand/logo-180.png)",
        WebkitMaskImage: "url(/brand/logo-180.png)",
        maskSize: "contain",
        WebkitMaskSize: "contain",
        maskRepeat: "no-repeat",
        WebkitMaskRepeat: "no-repeat",
        maskPosition: "center",
        WebkitMaskPosition: "center",
      }}
    />
  );
}

export function Logo({ size = 28, className }: { size?: number; className?: string; withText?: boolean; inverted?: boolean }) {
  return (
    <span className={cn("group/logo inline-flex items-center [&:hover_.logo-ring]:-translate-y-0.5", className)} role="img" aria-label="Program 180">
      <LogoMark size={size} />
    </span>
  );
}
