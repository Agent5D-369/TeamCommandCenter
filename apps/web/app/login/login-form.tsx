"use client";

import { useState, useTransition } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function LoginForm({
  tenantSlug,
  next
}: {
  tenantSlug: string;
  next: string;
}) {
  const [email, setEmail] = useState("admin@quicklaunch.demo");
  const [password, setPassword] = useState("quicklaunch-demo");
  const [message, setMessage] = useState("Internal operator login required.");
  const [isPending, startTransition] = useTransition();

  async function submit() {
    setMessage("Signing in...");
    const response = await fetch("/api/auth/login", {
      method: "POST",
      headers: {
        "content-type": "application/json"
      },
      body: JSON.stringify({
        tenantSlug,
        email,
        password,
        next
      })
    });
    const payload = (await response.json()) as {
      ok: boolean;
      message?: string;
      redirectTo?: string;
    };

    if (!payload.ok) {
      setMessage(payload.message ?? "Sign-in failed.");
      return;
    }

    window.location.href = payload.redirectTo ?? next;
  }

  return (
    <main className="dashboard-shell">
      <section className="mx-auto flex max-w-xl flex-col gap-6">
        <div className="glass-card flex flex-col gap-4 p-6">
          <Badge>Internal Access</Badge>
          <h1 className="text-4xl font-semibold text-stone-900">Operator sign-in</h1>
          <p className="text-stone-700">
            QuickLaunch Team Command Center is approval-first. Operators must authenticate before
            accessing the Vault, Approval Inbox, or admin controls.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardDescription>Local password auth</CardDescription>
            <CardTitle>{tenantSlug}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4">
            <label className="grid gap-2 text-sm text-stone-700">
              <span>Email</span>
              <input
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                type="email"
              />
            </label>
            <label className="grid gap-2 text-sm text-stone-700">
              <span>Password</span>
              <input
                className="rounded-xl border border-stone-300 bg-white/80 px-4 py-3"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                type="password"
              />
            </label>
            <button
              className="rounded-xl bg-emerald-800 px-5 py-3 text-sm font-medium text-white"
              type="button"
              onClick={() => startTransition(async () => submit())}
            >
              {isPending ? "Signing in..." : "Sign in"}
            </button>
            <p className="text-sm text-stone-600">{message}</p>
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
