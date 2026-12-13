import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import { MailCheck, PawPrint, Store } from "lucide-react";
import { toast } from "sonner";

import { Field, Hint, Logo } from "@/components/app-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/head";
import { friendlyMessage, isNetworkError, OFFLINE_MESSAGE, withNetworkRetry } from "@/lib/network";
import { cn } from "@/lib/utils";

type Mode = "signin" | "signup" | "forgot";

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>): { mode?: string } => {
    const mode = s["mode"];
    return mode === "signup" || mode === "forgot" ? { mode } : {};
  },
  head: () =>
    pageHead("Sign in", "Sign in or create a PetConnect account as a pet owner or a pet business."),
  component: AuthPage,
});

const ROLES = [
  { value: "owner", label: "Pet Owner", text: "Manage my pets and send requests.", icon: PawPrint },
  { value: "business", label: "Pet Business", text: "Staff of a shop, groomer, clinic or shelter.", icon: Store },
] as const;

function AuthPage() {
  const search = Route.useSearch();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const mode: Mode = search.mode === "signup" || search.mode === "forgot" ? search.mode : "signin";

  const [role, setRole] = useState<"owner" | "business">("owner");
  const [fullName, setFullName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [shopCode, setShopCode] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<{ email: string; kind: "confirm" | "reset" } | null>(null);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) void navigate({ to: "/home", replace: true });
    });
  }, [navigate]);

  function switchMode(next: Mode) {
    setError(null);
    setSentTo(null);
    void navigate({ to: "/auth", search: next === "signin" ? {} : { mode: next }, replace: true });
  }

  async function enterApp() {
    queryClient.removeQueries({ queryKey: ["session"] });
    await navigate({ to: "/home", replace: true });
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) return setError("Please enter your email address.");

    setBusy(true);
    try {
      if (mode === "forgot") {
        const { error: err } = await withNetworkRetry(() =>
          supabase.auth.resetPasswordForEmail(cleanEmail, {
            redirectTo: `${window.location.origin}/reset-password`,
          }),
        );
        if (err) return setError(friendlyMessage(err));
        return setSentTo({ email: cleanEmail, kind: "reset" });
      }

      if (mode === "signin") {
        const { error: err } = await withNetworkRetry(() =>
          supabase.auth.signInWithPassword({ email: cleanEmail, password }),
        );
        if (err) {
          if (isNetworkError(err)) return setError(OFFLINE_MESSAGE);
          return setError(
            err.message.toLowerCase().includes("confirm")
              ? "Please confirm your email first. Check your inbox for the link."
              : "That email or password isn't right. Please try again.",
          );
        }
        return await enterApp();
      }

      if (fullName.trim().length < 2) return setError("Please enter your name.");
      if (password.length < 8) return setError("Your password needs at least 8 characters.");
      if (role === "business") {
        if (businessName.trim().length < 2) return setError("Please enter your business name.");
        if (!shopCode.trim()) return setError("Please enter the shop code given to business staff.");
      }
      const { data, error: err } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          emailRedirectTo: window.location.origin,
          data:
            role === "business"
              ? {
                  role,
                  full_name: fullName.trim(),
                  business_name: businessName.trim(),
                  shop_code: shopCode.trim(),
                }
              : { role, full_name: fullName.trim() },
        },
      });
      if (err) {
        if (isNetworkError(err)) return setError(OFFLINE_MESSAGE);
        return setError(
          role === "business" && /database|unexpected/i.test(err.message)
            ? "We couldn't create the business account. Please check the shop code and try again."
            : err.message,
        );
      }
      if (data.session) return await enterApp();
      setSentTo({ email: cleanEmail, kind: "confirm" });
    } catch (caught) {
      setError(friendlyMessage(caught));
      toast.error("Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const title =
    mode === "signin" ? "Welcome back" : mode === "signup" ? "Create your account" : "Reset your password";

  return (
    <main className="mx-auto min-h-dvh max-w-xl px-5 py-8">
      <Link to="/" className="inline-flex items-center gap-3">
        <Logo size={44} />
        <span className="font-display text-2xl font-semibold text-primary">PetConnect</span>
      </Link>

      {sentTo ? (
        <div className="mt-10 rounded-3xl border bg-card p-6 text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
            <MailCheck className="size-7" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold">Check your email</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {sentTo.kind === "confirm"
              ? `We sent a confirmation link to ${sentTo.email}. Open it, then come back and sign in.`
              : `If an account exists for ${sentTo.email}, we sent a link to set a new password.`}
          </p>
          <Button className="mt-6 w-full" onClick={() => switchMode("signin")}>
            Back to sign in
          </Button>
          <Hint>Can't find it? Look in your spam folder.</Hint>
        </div>
      ) : (
        <>
          <h1 className="mt-8 text-3xl font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === "signin"
              ? "Sign in with your email and password."
              : mode === "signup"
                ? "Choose how you'll use PetConnect, then fill in your details."
                : "Enter your email and we'll send you a link to set a new password."}
          </p>

          <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
            {mode === "signup" ? (
              <>
                <fieldset>
                  <legend className="mb-1.5 text-sm font-semibold">I am a…</legend>
                  <div className="grid grid-cols-2 gap-3">
                    {ROLES.map(({ value, label, text, icon: Icon }) => (
                      <label key={value} className="cursor-pointer">
                        <input
                          type="radio"
                          name="role"
                          value={value}
                          checked={role === value}
                          onChange={() => setRole(value)}
                          className="peer sr-only"
                        />
                        <span
                          className={cn(
                            "flex h-full flex-col gap-1 rounded-2xl border-2 bg-card p-4 peer-focus-visible:ring-2 peer-focus-visible:ring-ring",
                            role === value ? "border-primary bg-primary/5" : "border-border",
                          )}
                        >
                          <Icon className="size-6 text-primary" aria-hidden="true" />
                          <span className="font-bold">{label}</span>
                          <span className="text-xs text-muted-foreground">{text}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </fieldset>
                <Field label="Your name" htmlFor="full-name">
                  <Input
                    id="full-name"
                    autoComplete="name"
                    maxLength={80}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                  />
                </Field>
                {role === "business" ? (
                  <>
                    <Field
                      label="Business name"
                      htmlFor="business-name"
                      hint="You can add the address, hours and services after signing in."
                    >
                      <Input
                        id="business-name"
                        maxLength={80}
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                      />
                    </Field>
                    <Field
                      label="Shop code"
                      htmlFor="shop-code"
                      hint="The staff code PetConnect gave your business."
                    >
                      <Input
                        id="shop-code"
                        autoComplete="off"
                        maxLength={40}
                        value={shopCode}
                        onChange={(e) => setShopCode(e.target.value)}
                      />
                    </Field>
                  </>
                ) : null}
              </>
            ) : null}

            <Field label="Email" htmlFor="email">
              <Input
                id="email"
                type="email"
                autoComplete="email"
                maxLength={255}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </Field>

            {mode !== "forgot" ? (
              <Field
                label="Password"
                htmlFor="password"
                {...(mode === "signup" ? { hint: "At least 8 characters." } : {})}
              >
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  maxLength={72}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </Field>
            ) : null}

            {error ? (
              <p role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
                {error}
              </p>
            ) : null}

            <div>
              <Button type="submit" size="lg" className="w-full" disabled={busy}>
                {busy
                  ? "Please wait…"
                  : mode === "signin"
                    ? "Sign in"
                    : mode === "signup"
                      ? "Create account"
                      : "Send reset link"}
              </Button>
              <Hint>
                {mode === "signup"
                  ? "You'll be signed in straight away. No email confirmation needed."
                  : mode === "signin"
                    ? "You'll go straight to your home screen."
                    : "The link opens a page where you choose a new password."}
              </Hint>
            </div>
          </form>

          <div className="mt-6 space-y-2 border-t pt-5">
            {mode !== "signin" ? (
              <Button variant="ghost" className="w-full" onClick={() => switchMode("signin")}>
                I already have an account – sign in
              </Button>
            ) : null}
            {mode !== "signup" ? (
              <Button variant="ghost" className="w-full" onClick={() => switchMode("signup")}>
                New here? Create an account
              </Button>
            ) : null}
            {mode === "signin" ? (
              <Button variant="ghost" className="w-full" onClick={() => switchMode("forgot")}>
                Forgot your password?
              </Button>
            ) : null}
          </div>
        </>
      )}
    </main>
  );
}
