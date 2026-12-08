"use client";

import { useState } from "react";
import type { Factor } from "@supabase/supabase-js";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { t } from "@/lib/i18n/sr";
import { createClient } from "@/lib/supabase/client";

const copy = t.auth;

interface Setup {
  id: string;
  qrCode: string;
  secret: string;
}

export function MfaForm({ factorId, factorListFailed }: { factorId: string | null; factorListFailed: boolean }) {
  const [setup, setSetup] = useState<Setup | null>(null);
  const [code, setCode] = useState("");
  const [error, setError] = useState(factorListFailed);
  const [busy, setBusy] = useState(false);
  const id = factorId ?? setup?.id;

  async function enroll() {
    setBusy(true);
    setError(false);
    try {
      const auth = createClient().auth;
      const factors = await auth.mfa.listFactors();
      if (factors.error) throw factors.error;
      const unfinished = factors.data.all.filter((factor: Factor) => factor.factor_type === "totp" && factor.status === "unverified");
      for (const factor of unfinished) {
        const result = await auth.mfa.unenroll({ factorId: factor.id });
        if (result.error) throw result.error;
      }

      const { data, error } = await auth.mfa.enroll({ factorType: "totp", issuer: "NA FITNESS" });
      if (error) throw error;
      setSetup({ id: data.id, qrCode: data.totp.qr_code, secret: data.totp.secret });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (!id || !/^\d{6}$/.test(code)) return;
    setBusy(true);
    setError(false);
    try {
      const { error } = await createClient().auth.mfa.challengeAndVerify({ factorId: id, code });
      if (error) throw error;
      window.location.replace("/trener");
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4">
      <h1 className="text-xl font-extrabold">{copy.mfaTitle}</h1>
      {error && <p role="alert" className="rounded-xl bg-danger-soft px-3.5 py-2.5 text-sm text-danger">{copy.mfaError}</p>}
      {!id && (factorListFailed
        ? <Button type="button" onClick={() => window.location.reload()}>{t.common.retry}</Button>
        : <Button type="button" loading={busy} onClick={enroll}>{copy.mfaEnroll}</Button>)}
      {setup && (
        <div className="grid gap-2">
          <p className="text-sm text-ink-2">{copy.mfaScan}</p>
          <img className="size-40 rounded-lg bg-white p-2" src={setup.qrCode} alt={copy.mfaEnroll} />
          <p className="text-sm text-ink-2">{copy.mfaSecret}</p>
          <code className="break-all rounded-lg bg-subtle p-2 text-sm">{setup.secret}</code>
        </div>
      )}
      {id && (
        <form className="grid gap-3" onSubmit={(event) => { event.preventDefault(); void verify(); }}>
          <Field label={copy.mfaCode} htmlFor="mfa-code">
            <Input id="mfa-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}"
              value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, ""))} required />
          </Field>
          <Button type="submit" size="lg" loading={busy} disabled={code.length !== 6}>{copy.verifyCode}</Button>
        </form>
      )}
      <form action="/auth/odjava" method="post">
        <button className="min-h-11 text-sm font-semibold text-accent">{t.common.signOut}</button>
      </form>
    </div>
  );
}
