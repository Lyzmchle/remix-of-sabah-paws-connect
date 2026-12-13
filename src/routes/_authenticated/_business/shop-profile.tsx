import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";

import { AccountCard } from "@/components/account-card";
import {
  Card,
  ConfirmButton,
  EmptyState,
  Field,
  Hint,
  PageHeader,
  PageSkeleton,
  RouteError,
  RouteNotFound,
  selectClass,
  VerifiedBadge,
} from "@/components/app-ui";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { CATEGORIES, CATEGORY_LABELS, DAY_NAMES, type BusinessCategory } from "@/lib/domain";
import { pageHead } from "@/lib/head";
import { myBusinessQuery, profileQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { friendlyMessage } from "@/lib/network";

type Business = Tables<"businesses">;
type Service = Tables<"services">;

export const Route = createFileRoute("/_authenticated/_business/shop-profile")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(myBusinessQuery(context.session.userId)),
      context.queryClient.ensureQueryData(profileQuery(context.session.userId)),
    ]),
  head: () => pageHead("Shop profile", "Edit your business profile and services."),
  pendingComponent: PageSkeleton,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: ShopProfilePage,
});

async function refreshBusiness(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all(
    ["my-business", "browse", "business"].map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  );
}

function ShopProfilePage() {
  const { session } = Route.useRouteContext();
  const { data: business } = useSuspenseQuery(myBusinessQuery(session.userId));
  if (!business) {
    return (
      <div className="px-4 pt-10">
        <EmptyState title="No shop found" text="No shop is linked to this account yet." />
      </div>
    );
  }
  return (
    <div>
      <PageHeader title="Shop profile" subtitle="What pet owners see about your business." />
      <div className="space-y-8 px-4">
        <BusinessForm business={business} />
        <ServicesSection businessId={business.id} services={business.services} />
        <AccountCard />
      </div>
    </div>
  );
}

function BusinessForm({ business }: { business: Business }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(business.name);
  const [category, setCategory] = useState<BusinessCategory>(business.category);
  const [description, setDescription] = useState(business.description);
  const [address, setAddress] = useState(business.address);
  const [town, setTown] = useState(business.town);
  const [phone, setPhone] = useState(business.phone);
  const [openDays, setOpenDays] = useState<number[]>(business.open_days);
  const [openTime, setOpenTime] = useState(business.open_time.slice(0, 5));
  const [closeTime, setCloseTime] = useState(business.close_time.slice(0, 5));
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      const { error: err } = await supabase
        .from("businesses")
        .update({
          name: name.trim(),
          category,
          description: description.trim(),
          address: address.trim(),
          town: town.trim(),
          phone: phone.trim(),
          open_days: [...openDays].sort(),
          open_time: openTime,
          close_time: closeTime,
        })
        .eq("id", business.id)
        .select("id")
        .single();
      if (err) throw new Error(friendlyMessage(err));
    },
    onSuccess: async () => {
      toast.success("Shop profile saved.");
      await refreshBusiness(queryClient);
    },
    onError: (err) => setError(`We couldn't save your shop profile. ${err.message}`),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (save.isPending) return;
    setError(null);
    if (name.trim().length < 2) return setError("Please enter your business name.");
    if (openDays.length === 0) return setError("Please choose at least one opening day.");
    if (!openTime || !closeTime || closeTime <= openTime) {
      return setError("The closing time must be later than the opening time.");
    }
    save.mutate();
  }

  return (
    <Card>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-xl font-semibold">Business details</h2>
          {business.verified ? <VerifiedBadge /> : null}
        </div>
        <p className="rounded-2xl bg-muted p-3 text-sm text-muted-foreground">
          {business.verified
            ? "Your shop is verified. Pet owners see the Verified badge next to your name."
            : "Your shop is not verified yet. Only a PetConnect admin can add the Verified badge."}
        </p>
        <Field label="Business name" htmlFor="b-name">
          <Input id="b-name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Type of business" htmlFor="b-category">
          <select
            id="b-category"
            className={selectClass}
            value={category}
            onChange={(e) => {
              const next = CATEGORIES.find((c) => c === e.target.value);
              if (next) setCategory(next);
            }}
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </Field>
        <Field
          label="About your business"
          htmlFor="b-description"
          hint="One or two sentences about what you offer."
        >
          <Textarea
            id="b-description"
            maxLength={600}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Field>
        <Field label="Address" htmlFor="b-address">
          <Input id="b-address" maxLength={160} value={address} onChange={(e) => setAddress(e.target.value)} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Town" htmlFor="b-town" hint="For example: Kota Kinabalu">
            <Input id="b-town" maxLength={60} value={town} onChange={(e) => setTown(e.target.value)} />
          </Field>
          <Field label="Phone" htmlFor="b-phone">
            <Input id="b-phone" type="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} />
          </Field>
        </div>
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold">Opening days</legend>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4, 5, 6, 0].map((day) => {
              const on = openDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={on}
                  onClick={() =>
                    setOpenDays((days) => (on ? days.filter((d) => d !== day) : [...days, day]))
                  }
                  className={cn(
                    "h-11 min-w-12 cursor-pointer rounded-full border px-3 text-sm font-bold",
                    on ? "border-primary bg-primary text-primary-foreground" : "bg-card text-muted-foreground",
                  )}
                >
                  {DAY_NAMES[day]}
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">Tap a day to switch it on or off.</p>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Opens at" htmlFor="b-open">
            <Input id="b-open" type="time" value={openTime} onChange={(e) => setOpenTime(e.target.value)} />
          </Field>
          <Field label="Closes at" htmlFor="b-close">
            <Input id="b-close" type="time" value={closeTime} onChange={(e) => setCloseTime(e.target.value)} />
          </Field>
        </div>
        {error ? (
          <p role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
            {error}
          </p>
        ) : null}
        <div>
          <Button type="submit" size="lg" className="w-full" disabled={save.isPending}>
            {save.isPending ? "Saving…" : "Save shop profile"}
          </Button>
          <Hint>Pet owners see the changes as soon as you save.</Hint>
        </div>
      </form>
    </Card>
  );
}

function ServicesSection({ businessId, services }: { businessId: string; services: Service[] }) {
  const queryClient = useQueryClient();
  // undefined: closed, null: adding, a service: editing it
  const [editing, setEditing] = useState<Service | null | undefined>(undefined);
  const sorted = [...services].sort((a, b) => a.name.localeCompare(b.name));

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("services").delete().eq("id", id).select("id").single();
      if (error) throw new Error(friendlyMessage(error));
    },
    onSuccess: async () => {
      toast.success("Service deleted.");
      await refreshBusiness(queryClient);
    },
    onError: (err) => toast.error(`We couldn't delete this service. ${err.message}`),
  });

  return (
    <section>
      <h2 className="text-xl font-semibold">Services</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        What pet owners can book. A clear description helps them choose.
      </p>
      <div className="mt-3">
        <Button className="w-full" onClick={() => setEditing(null)}>
          <Plus aria-hidden="true" />
          Add a service
        </Button>
        <Hint>Give it a name, a short description and a price.</Hint>
      </div>
      <div className="mt-3 space-y-3">
        {sorted.length === 0 ? (
          <EmptyState
            title="No services yet"
            text="Add your first service so pet owners can book an appointment with you."
          />
        ) : (
          sorted.map((s) => (
            <Card key={s.id}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <h3 className="min-w-0 text-lg font-semibold">{s.name}</h3>
                {s.price_text ? (
                  <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground">
                    {s.price_text}
                  </span>
                ) : null}
              </div>
              <p className="mt-1 text-sm text-muted-foreground">{s.description}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => setEditing(s)}>
                  <Pencil aria-hidden="true" />
                  Edit service
                </Button>
                <ConfirmButton
                  label="Delete service"
                  icon={Trash2}
                  title={`Delete “${s.name}”?`}
                  text="Pet owners will no longer be able to book it."
                  confirmLabel="Delete service"
                  disabled={remove.isPending}
                  onConfirm={() => remove.mutate(s.id)}
                />
              </div>
            </Card>
          ))
        )}
      </div>

      <Dialog open={editing !== undefined} onOpenChange={(open) => (open ? undefined : setEditing(undefined))}>
        <DialogContent>
          {editing !== undefined ? (
            <ServiceForm service={editing} businessId={businessId} onClose={() => setEditing(undefined)} />
          ) : null}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function ServiceForm({
  service,
  businessId,
  onClose,
}: {
  service: Service | null;
  businessId: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(service?.name ?? "");
  const [description, setDescription] = useState(service?.description ?? "");
  const [price, setPrice] = useState(service?.price_text ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      const values = { name: name.trim(), description: description.trim(), price_text: price.trim() };
      const res = service
        ? await supabase.from("services").update(values).eq("id", service.id).select("id").single()
        : await supabase
            .from("services")
            .insert({ ...values, business_id: businessId })
            .select("id")
            .single();
      if (res.error) throw new Error(friendlyMessage(res.error));
    },
    onSuccess: async () => {
      toast.success(service ? "Service saved." : "Service added.");
      await refreshBusiness(queryClient);
      onClose();
    },
    onError: (err) => setError(`We couldn't save this service. ${err.message}`),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (save.isPending) return;
    setError(null);
    if (!name.trim()) return setError("Please enter the service name.");
    if (description.trim().length < 15) {
      return setError("Please describe the service in at least a short sentence (15 characters or more).");
    }
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <DialogHeader>
        <DialogTitle className="text-xl">{service ? "Edit service" : "Add a service"}</DialogTitle>
        <DialogDescription>Pet owners read this before they book.</DialogDescription>
      </DialogHeader>
      <Field label="Service name" htmlFor="s-name" hint="For example: Full grooming">
        <Input id="s-name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field
        label="Description"
        htmlFor="s-description"
        hint="Say what's included, how long it takes and what to bring."
      >
        <Textarea
          id="s-description"
          maxLength={500}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field label="Price" htmlFor="s-price" hint="Optional. For example: RM 60 or From RM 45">
        <Input id="s-price" maxLength={40} value={price} onChange={(e) => setPrice(e.target.value)} />
      </Field>
      {error ? (
        <p role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}
      <div>
        <Button type="submit" size="lg" className="w-full" disabled={save.isPending}>
          {save.isPending ? "Saving…" : service ? "Save changes" : "Add service"}
        </Button>
        <Hint>Saved to your shop profile straight away.</Hint>
      </div>
    </form>
  );
}
