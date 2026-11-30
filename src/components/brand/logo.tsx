import { useId } from "react";
import { cn } from "@/lib/utils/cn";

/** NA FITNESS mark: two crossing rose-gold waves that form the N and the A. */
export function LogoMark({ size = 28, className }: { size?: number; className?: string }) {
  const id = useId().replace(/:/g, "");
  return (
    <svg aria-hidden viewBox="20 30 650 290" width={size * 1.6} height={size * 0.72} className={cn("logo-ring shrink-0 overflow-visible transition-transform duration-700 ease-[cubic-bezier(.2,.7,.2,1)]", className)}>
      <defs>
        <linearGradient id={`rg${id}`} gradientUnits="userSpaceOnUse" x1="40" y1="80" x2="640" y2="320">
          <stop offset="0" stopColor="#F6DCCB" /><stop offset=".45" stopColor="#C9967E" /><stop offset=".7" stopColor="#E9C2AC" /><stop offset="1" stopColor="#A8735E" />
        </linearGradient>
      </defs>
      <g fill={`url(#rg${id})`}>
        <path d="M40 300 C120 255 175 150 250 142 C310 136 345 215 378 270 C390 288 400 296 412 300 C394 298 380 290 366 272 C334 228 306 162 252 160 C186 158 130 252 40 300Z" />
        <path d="M318 300 C392 262 425 160 488 146 C540 136 574 210 600 262 C608 278 616 290 626 298 C610 294 598 282 588 266 C560 222 536 164 490 164 C436 166 404 262 318 300Z" />
        <path d="M612 296 C660 260 676 170 640 96 C622 62 596 48 572 44 C602 52 624 72 636 104 C662 170 650 248 612 296Z" opacity=".9" />
      </g>
    </svg>
  );
}

export function Logo({ size = 28, className, withText = true }: { size?: number; className?: string; withText?: boolean; inverted?: boolean }) {
  return (
    <span className={cn("group/logo inline-flex items-center gap-2.5 [&:hover_.logo-ring]:-translate-y-0.5", className)}>
      <LogoMark size={size} />
      {withText && (
        <span className="text-gold font-display font-light leading-none tracking-[0.22em]" style={{ fontSize: Math.round(size * 0.62) }}>
          NA FITNESS
        </span>
      )}
    </span>
  );
}
