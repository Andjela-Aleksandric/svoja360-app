"use client";
import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";

// Legacy dashboard invitations may carry the signed-in session in the URL fragment.
export function HashSessionHandler() {
  useEffect(() => {
    if (window.location.pathname.startsWith("/nova-lozinka")) return; // handled on that page
    const hash = new URLSearchParams(window.location.hash.slice(1));
    if (hash.get("error_code") || hash.get("error")) {
      window.location.replace("/prijava?greska=link");
      return;
    }
    const access_token = hash.get("access_token");
    const refresh_token = hash.get("refresh_token");
    if (!access_token || !refresh_token) return;
    const type = hash.get("type");
    history.replaceState(null, "", window.location.pathname + window.location.search);
    createClient().auth.setSession({ access_token, refresh_token }).then((res: { error: unknown }) => {
      if (res.error) { window.location.replace("/prijava?greska=link"); return; }
      window.location.replace(type === "recovery" ? "/nova-lozinka" : "/");
    });
  }, []);
  return null;
}
