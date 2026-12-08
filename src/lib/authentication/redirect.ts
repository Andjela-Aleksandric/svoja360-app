const base = "https://app.invalid";

export function safeAuthRedirect(value: string | null | undefined): string {
  if (!value?.startsWith("/") || value.startsWith("//") || value.includes("\\")) return "/";
  const destination = new URL(value, base);
  if (destination.origin !== base || !/^\/(?:klijent|trener)(?:\/|$)/.test(destination.pathname)) return "/";
  return destination.pathname + destination.search;
}

export function loginOtpType(value: string | null | undefined) {
  return value === "invite" || value === "email" || value === "magiclink" ? value : null;
}
