import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Field, Hint, Logo } from "@/components/app-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/head";
import { friendlyMessage, withNetworkRetry } from "@/lib/network";

export const Route = createFileRoute("/reset-password")({
  head: () => pageHead("Set a new password", "Choose a new password for your PetConnect account."),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [ready, setReady] = useState<"checking" | "yes" | "no">("checking");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fromLink = window.location.hash.includes("type=recovery");
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) setReady("yes");
    });
    void supabase.auth.getSession().then(({ data: s }) => {
      if (s.session) setReady("yes");
      else if (!fromLink) setReady("no");
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (password.length < 8) return setError("Your password needs at least 8 characters.");
    setBusy(true);
    setError(null);
    const { error: err } = await withNetworkRetry(() => supabase.auth.updateUser({ password }));
    setBusy(false);
    if (err) return setError(friendlyMessage(err));
    toast.success("Your password has been changed.");
    queryClient.removeQueries({ queryKey: ["session"] });
    await navigate({ to: "/home", replace: true });
  }

  return (
    <main className="mx-auto min-h-dvh max-w-xl px-5 py-8">
      <Link to="/" className="inline-flex items-center gap-3">
        <Logo size={44} />
        <span className="font-display text-2xl font-semibold text-primary">PetConnect</span>
      </Link>
      <h1 className="mt-8 text-3xl font-semibold">Set a new password</h1>

      {ready === "checking" ? (
        <p className="mt-4 text-sm text-muted-foreground" role="status">
          Checking your reset link…
        </p>
      ) : ready === "no" ? (
        <div className="mt-4 space-y-4">
          <p className="text-sm text-muted-foreground">
            This reset link has expired or was already used. Ask for a new one.
          </p>
          <Button asChild className="w-full">
            <Link to="/auth" search={{ mode: "forgot" }}>
              Send a new reset link
            </Link>
          </Button>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
          <Field label="New password" htmlFor="new-password" hint="At least 8 characters.">
            <Input
              id="new-password"
              type="password"
              autoComplete="new-password"
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          {error ? (
            <p role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
              {error}
            </p>
          ) : null}
          <div>
            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? "Saving…" : "Save new password"}
            </Button>
            <Hint>You'll be signed in right after saving.</Hint>
          </div>
        </form>
      )}
    </main>
  );
}
