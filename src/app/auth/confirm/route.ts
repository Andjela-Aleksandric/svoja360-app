import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { loginOtpType, safeAuthRedirect } from "@/lib/authentication/redirect";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  if (tokenHash && loginOtpType(type)) {
    return NextResponse.redirect(new URL(`/potvrdi-prijavu?${searchParams}`, origin));
  }

  if (tokenHash && type === "recovery") {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL("/nova-lozinka", origin));
  }
  return NextResponse.redirect(new URL("/prijava?greska=link", origin));
}

export async function POST(request: NextRequest) {
  const origin = request.nextUrl.origin;
  if (request.headers.get("Origin") !== origin && request.headers.get("Sec-Fetch-Site") !== "same-origin") {
    return new Response(null, { status: 403 });
  }

  const form = await request.formData().catch(() => null);
  const tokenHash = form?.get("token_hash");
  const type = loginOtpType(String(form?.get("type") ?? ""));
  if (typeof tokenHash === "string" && tokenHash.length > 0 && tokenHash.length <= 256 && type) {
    const supabase = await createClient();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return NextResponse.redirect(new URL(safeAuthRedirect(String(form?.get("next") ?? "")), origin), 303);
  }
  return NextResponse.redirect(new URL("/prijava?greska=link", origin), 303);
}
