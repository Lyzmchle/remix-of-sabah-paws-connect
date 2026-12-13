import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CalendarCheck, HeartHandshake, Syringe } from "lucide-react";

import { Logo } from "@/components/app-ui";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { pageHead } from "@/lib/head";

export const Route = createFileRoute("/")({
  head: () =>
    pageHead(
      "Pets and pet businesses in Sabah",
      "Adopt a pet, book groomers and clinics, and keep vaccination records in one place. For pet owners and pet businesses in Sabah, Malaysia.",
    ),
  component: Index,
});

const FEATURES = [
  {
    icon: HeartHandshake,
    title: "Adopt a pet",
    text: "Browse pets looking for a home at shelters and shops across Sabah.",
  },
  {
    icon: CalendarCheck,
    title: "Book a visit",
    text: "Send appointment requests and enquiries to pet shops, groomers and clinics.",
  },
  {
    icon: Syringe,
    title: "Track vaccinations",
    text: "See each pet's records and know when the next dose is due.",
  },
];

function Index() {
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSignedIn(!!data.session));
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col px-5 py-8">
      <div className="flex items-center gap-3">
        <Logo size={48} />
        <span className="font-display text-2xl font-semibold text-primary">PetConnect</span>
      </div>

      <section className="mt-10 rounded-[2rem] bg-primary p-7 text-primary-foreground shadow-lg">
        <h1 className="text-3xl leading-tight font-semibold">
          Everything your pet needs in Sabah, in one place
        </h1>
        <p className="mt-3 text-base opacity-90">
          Connect with pet shops, groomers, clinics and shelters from Kota Kinabalu to Tawau.
        </p>
      </section>

      <ul className="mt-6 space-y-3">
        {FEATURES.map(({ icon: Icon, title, text }) => (
          <li
            key={title}
            className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-3xl border bg-card p-4"
          >
            <div className="flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
              <Icon className="size-6" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold">{title}</h2>
              <p className="text-sm text-muted-foreground">{text}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-8 space-y-3">
        {signedIn ? (
          <div>
            <Button asChild size="lg" className="w-full">
              <Link to="/home">Open PetConnect</Link>
            </Button>
            <p className="mt-1.5 text-center text-xs text-muted-foreground">
              You're signed in. Continue where you left off.
            </p>
          </div>
        ) : (
          <>
            <div>
              <Button asChild size="lg" className="w-full">
                <Link to="/auth" search={{ mode: "signup" }}>
                  Create an account
                </Link>
              </Button>
              <p className="mt-1.5 text-center text-xs text-muted-foreground">
                Free for pet owners and pet businesses.
              </p>
            </div>
            <div>
              <Button asChild size="lg" variant="outline" className="w-full">
                <Link to="/auth">Sign in</Link>
              </Button>
              <p className="mt-1.5 text-center text-xs text-muted-foreground">
                Already have an account? Use your email and password.
              </p>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
