"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { safeAuthRedirect } from "@/lib/authentication/redirect";
import { t } from "@/lib/i18n/sr";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

const copy = t.auth;

export function SignInForm() {
  const params = useSearchParams();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(params.has("kod") || params.has("greska"));
  const [status, setStatus] = useState("");
  const [error, setError] = useState(params.get("greska") === "link" ? copy.linkExpired : "");
  const [loading, setLoading] = useState(false);
  const destination = safeAuthRedirect(params.get("next"));

  async function requestLink() {
    setLoading(true);
    setStatus("");
    setError("");
    try {
      const callback = new URL("/auth/callback", window.location.origin);
      callback.searchParams.set("next", destination);
      const result = await createClient().auth.signInWithOtp({
        email: email.trim().toLowerCase(),
        options: { shouldCreateUser: false, emailRedirectTo: callback.href },
      });
      if (result.error && (result.error.status === 0 || (result.error.status ?? 0) >= 500)) {
        setError(copy.emailUnavailable);
        return;
      }
      setStatus(copy.emailRequested);
    } catch {
      setError(copy.emailUnavailable);
    } finally {
      setLoading(false);
    }
  }

  async function verifyCode() {
    setLoading(true);
    setError("");
    try {
      const { error } = await createClient().auth.verifyOtp({
        email: email.trim().toLowerCase(),
        token: code.trim(),
        type: "email",
      });
      if (error) {
        setError(copy.invalidCode);
        return;
      }
      window.location.replace(destination);
    } catch {
      setError(copy.invalidCode);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="grid gap-5" onSubmit={(event) => {
      event.preventDefault();
      void (showCode ? verifyCode() : requestLink());
    }}>
      <div>
        <h1 className="text-xl font-extrabold tracking-tight">{copy.signInTitle}</h1>
        <p className="mt-1 text-sm text-muted">{copy.passwordlessSubtitle}</p>
      </div>
      <Field label={copy.email} htmlFor="email">
        <Input id="email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
      </Field>
      {showCode && (
        <Field label={copy.emailCode} htmlFor="email-code">
          <Input id="email-code" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6,10}" maxLength={10}
            value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} required />
        </Field>
      )}
      {error && <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{error}</p>}
      {status && <p role="status" className="text-sm text-ink-2">{status}</p>}
      <Button type="submit" size="lg" loading={loading} disabled={!email || (showCode && code.length < 6)}>
        {showCode ? copy.verifyCode : copy.sendLoginLink}
      </Button>
      <button type="button" disabled={loading} className="min-h-11 rounded-lg text-sm font-semibold text-accent"
        onClick={() => { setShowCode(!showCode); setError(""); }}>
        {showCode ? copy.sendLoginLink : copy.haveEmailCode}
      </button>
    </form>
  );
}
