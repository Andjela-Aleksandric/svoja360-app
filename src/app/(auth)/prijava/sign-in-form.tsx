"use client";

import Link from "next/link";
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
  const [password, setPassword] = useState("");
  const [error, setError] = useState(params.get("greska") === "link" ? copy.linkExpired : "");
  const [loading, setLoading] = useState(false);
  const destination = safeAuthRedirect(params.get("next"));

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    try {
      const { error } = await createClient().auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
      });
      if (error) {
        setError(copy.invalidCredentials);
        return;
      }
      window.location.replace(destination);
    } catch {
      setError(copy.invalidCredentials);
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="grid gap-5" onSubmit={onSubmit}>
      <div>
        <h1 className="text-xl font-bold tracking-tight">{copy.signInTitle}</h1>
        <p className="mt-1 text-sm text-muted">{copy.signInSubtitle}</p>
      </div>
      <Field label={copy.email} htmlFor="email">
        <Input
          id="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />
      </Field>
      <Field label={copy.password} htmlFor="password">
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />
      </Field>
      {error && (
        <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">
          {error}
        </p>
      )}
      <Button type="submit" size="lg" loading={loading} disabled={!email || !password}>
        {loading ? copy.signingIn : copy.signIn}
      </Button>
      <Link href="/zaboravljena-lozinka" className="text-center text-sm font-semibold text-muted hover:text-ink">
        {copy.forgotPassword}
      </Link>
    </form>
  );
}
