import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { toast } from "sonner";

import { Card, Field, Hint } from "@/components/app-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useSession, useSignOut } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";
import { profileQuery } from "@/lib/queries";
import { friendlyMessage } from "@/lib/network";

/** The signed-in person's own name, phone and sign-out. Used on both Profile tabs. */
export function AccountCard() {
  const session = useSession();
  const signOut = useSignOut();
  const queryClient = useQueryClient();
  const { data: profile } = useSuspenseQuery(profileQuery(session.userId));
  const [fullName, setFullName] = useState(profile.full_name);
  const [phone, setPhone] = useState(profile.phone);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      const { error: err } = await supabase
        .from("profiles")
        .update({ full_name: fullName.trim(), phone: phone.trim() })
        .eq("id", session.userId)
        .select("id")
        .single();
      if (err) throw new Error(friendlyMessage(err));
    },
    onSuccess: async () => {
      toast.success("Your details were saved.");
      await queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
    onError: (err) => setError(`We couldn't save your details. ${err.message}`),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (save.isPending) return;
    setError(null);
    if (fullName.trim().length < 2) return setError("Please enter your name.");
    save.mutate();
  }

  return (
    <div className="space-y-4">
      <Card>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <h2 className="text-xl font-semibold">Your details</h2>
          <Field label="Email" htmlFor="acc-email" hint="Used to sign in. It can't be changed here.">
            <Input id="acc-email" value={session.email} readOnly disabled />
          </Field>
          <Field label="Your name" htmlFor="acc-name">
            <Input
              id="acc-name"
              autoComplete="name"
              maxLength={80}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </Field>
          <Field
            label="Phone number"
            htmlFor="acc-phone"
            hint="Optional. Shown only to businesses you send a request to."
          >
            <Input
              id="acc-phone"
              type="tel"
              autoComplete="tel"
              maxLength={30}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </Field>
          {error ? (
            <p role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
              {error}
            </p>
          ) : null}
          <div>
            <Button type="submit" className="w-full" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save my details"}
            </Button>
            <Hint>Updates your name and phone number.</Hint>
          </div>
        </form>
      </Card>
      <Card>
        <Button variant="outline" className="w-full" onClick={() => void signOut()}>
          <LogOut aria-hidden="true" />
          Sign out
        </Button>
        <Hint>You'll need your email and password to sign in again.</Hint>
      </Card>
    </div>
  );
}
