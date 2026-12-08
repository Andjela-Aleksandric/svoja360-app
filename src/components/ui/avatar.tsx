import { cn } from "@/lib/utils/cn";
import { initials } from "@/lib/utils/format";

const palette = ["bg-accent-soft text-accent", "bg-copper-soft text-copper-ink", "bg-subtle text-ink-2"];

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export function Avatar({ name, src, size = 40, className }: { name: string | null | undefined; src?: string | null; size?: number; className?: string }) {
  const style = { width: size, height: size, fontSize: Math.max(11, Math.round(size * 0.36)) };
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" style={style} className={cn("shrink-0 rounded-full object-cover transition-transform duration-200 group-hover:scale-105", className)} />;
  }
  return (
    <span aria-hidden style={style} className={cn("inline-grid shrink-0 place-items-center rounded-full font-bold transition-transform duration-200 group-hover:scale-105", palette[hash(name ?? "") % palette.length], className)}>
      {initials(name)}
    </span>
  );
}
