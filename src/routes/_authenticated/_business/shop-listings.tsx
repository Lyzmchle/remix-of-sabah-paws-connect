import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { Pencil, Plus, Tags, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  Card,
  ConfirmButton,
  EmptyState,
  Field,
  Hint,
  PageHeader,
  PageSkeleton,
  Photo,
  RouteError,
  RouteNotFound,
  selectClass,
} from "@/components/app-ui";
import { PhotoInput } from "@/components/photo-input";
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
import { SPECIES } from "@/lib/domain";
import { pageHead } from "@/lib/head";
import { uploadPhoto } from "@/lib/photos";
import { shopListingsQuery } from "@/lib/queries";
import { friendlyMessage } from "@/lib/network";

type Listing = Tables<"pet_listings">;

const STATUS_OPTIONS = [
  ["available", "Available"],
  ["reserved", "Reserved"],
  ["adopted", "Adopted"],
] as const;

export const Route = createFileRoute("/_authenticated/_business/shop-listings")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(shopListingsQuery(context.businessId)),
  head: () => pageHead("Pet listings", "Add, edit and delete your shop's pets for adoption."),
  pendingComponent: PageSkeleton,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: ShopListingsPage,
});

async function refreshListings(queryClient: ReturnType<typeof useQueryClient>) {
  await Promise.all(
    ["shop-listings", "browse", "listing", "business"].map((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }),
    ),
  );
}

function ShopListingsPage() {
  const { businessId } = Route.useRouteContext();
  const { data: listings } = useSuspenseQuery(shopListingsQuery(businessId));
  const queryClient = useQueryClient();
  // undefined: closed, null: adding, a listing: editing it
  const [editing, setEditing] = useState<Listing | null | undefined>(undefined);

  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("pet_listings").delete().eq("id", id).select("id").single();
      if (error) throw new Error(friendlyMessage(error));
    },
    onSuccess: async () => {
      toast.success("Listing deleted.");
      await refreshListings(queryClient);
    },
    onError: (err) => toast.error(`We couldn't delete this listing. ${err.message}`),
  });

  return (
    <div>
      <PageHeader title="Pet listings" subtitle="Pets your shop is offering for adoption." />
      <div className="space-y-4 px-4">
        <div>
          <Button size="lg" className="w-full" onClick={() => setEditing(null)}>
            <Plus aria-hidden="true" />
            Add a listing
          </Button>
          <Hint>Pet owners see new listings on their Home screen right away.</Hint>
        </div>

        {listings.length === 0 ? (
          <EmptyState
            icon={Tags}
            title="No listings yet"
            text="Add a pet that's looking for a home. You can edit or delete it at any time."
          />
        ) : (
          <ul className="space-y-3">
            {listings.map((l) => (
              <li key={l.id}>
                <Card>
                  <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
                    <Photo
                      bucket="listing-photos"
                      value={l.photo_url}
                      alt={`${l.name}, ${l.species}`}
                      className="size-20 rounded-2xl"
                    />
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-semibold">{l.name}</h2>
                      <p className="text-sm text-muted-foreground">
                        {[l.species, l.breed, l.age_text].filter(Boolean).join(" · ")}
                      </p>
                      <p className="text-sm font-bold capitalize text-primary">{l.status}</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => setEditing(l)}>
                      <Pencil aria-hidden="true" />
                      Edit listing
                    </Button>
                    <ConfirmButton
                      label="Delete listing"
                      icon={Trash2}
                      title={`Delete ${l.name}'s listing?`}
                      text="Pet owners will no longer see it. This can't be undone."
                      confirmLabel="Delete listing"
                      disabled={remove.isPending}
                      onConfirm={() => remove.mutate(l.id)}
                    />
                  </div>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={editing !== undefined} onOpenChange={(open) => (open ? undefined : setEditing(undefined))}>
        <DialogContent>
          {editing !== undefined ? (
            <ListingForm listing={editing} businessId={businessId} onClose={() => setEditing(undefined)} />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ListingForm({
  listing,
  businessId,
  onClose,
}: {
  listing: Listing | null;
  businessId: string;
  onClose: () => void;
}) {
  const { session } = Route.useRouteContext();
  const queryClient = useQueryClient();
  const [name, setName] = useState(listing?.name ?? "");
  const [species, setSpecies] = useState(listing?.species ?? "Cat");
  const [breed, setBreed] = useState(listing?.breed ?? "");
  const [ageText, setAgeText] = useState(listing?.age_text ?? "");
  const [gender, setGender] = useState(listing?.gender ?? "");
  const [description, setDescription] = useState(listing?.description ?? "");
  const [status, setStatus] = useState(listing?.status ?? "available");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      const photo = file ? await uploadPhoto("listing-photos", session.userId, file) : null;
      const values = {
        name: name.trim(),
        species,
        breed: breed.trim(),
        age_text: ageText.trim(),
        gender,
        description: description.trim(),
        status,
        ...(photo ? { photo_url: photo } : {}),
      };
      // Reading the row back proves the change was stored, not just sent.
      const res = listing
        ? await supabase.from("pet_listings").update(values).eq("id", listing.id).select("id").single()
        : await supabase
            .from("pet_listings")
            .insert({ ...values, business_id: businessId })
            .select("id")
            .single();
      if (res.error) throw new Error(friendlyMessage(res.error));
    },
    onSuccess: async () => {
      toast.success(listing ? "Listing saved." : `${name.trim()} is now listed.`);
      await refreshListings(queryClient);
      onClose();
    },
    onError: (err) => setError(`We couldn't save this listing. ${err.message}`),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (save.isPending) return;
    setError(null);
    if (!name.trim()) return setError("Please enter the pet's name.");
    if (description.trim().length < 10) {
      return setError("Please describe the pet in a sentence or two so adopters know what to expect.");
    }
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <DialogHeader>
        <DialogTitle className="text-xl">{listing ? `Edit ${listing.name}` : "Add a listing"}</DialogTitle>
        <DialogDescription>Shown to pet owners browsing pets for adoption.</DialogDescription>
      </DialogHeader>
      <Field label="Pet's name" htmlFor="l-name">
        <Input id="l-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Species" htmlFor="l-species">
          <select id="l-species" className={selectClass} value={species} onChange={(e) => setSpecies(e.target.value)}>
            {SPECIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Gender" htmlFor="l-gender">
          <select id="l-gender" className={selectClass} value={gender} onChange={(e) => setGender(e.target.value)}>
            <option value="">Not sure</option>
            <option value="Male">Male</option>
            <option value="Female">Female</option>
          </select>
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Breed" htmlFor="l-breed">
          <Input id="l-breed" maxLength={60} value={breed} onChange={(e) => setBreed(e.target.value)} />
        </Field>
        <Field label="Age" htmlFor="l-age" hint="For example: 8 months">
          <Input id="l-age" maxLength={30} value={ageText} onChange={(e) => setAgeText(e.target.value)} />
        </Field>
      </div>
      <Field
        label="Description"
        htmlFor="l-description"
        hint="Temperament, health, and what kind of home suits this pet."
      >
        <Textarea
          id="l-description"
          maxLength={800}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </Field>
      <Field label="Status" htmlFor="l-status" hint="Adopted pets are hidden from pet owners.">
        <select id="l-status" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}>
          {STATUS_OPTIONS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </Field>
      <PhotoInput
        id="l-photo"
        bucket="listing-photos"
        current={listing?.photo_url ?? null}
        file={file}
        onChange={setFile}
      />
      {error ? (
        <p role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}
      <div>
        <Button type="submit" size="lg" className="w-full" disabled={save.isPending}>
          {save.isPending ? "Saving…" : listing ? "Save changes" : "Add listing"}
        </Button>
        <Hint>Changes are saved to your shop and stay after you close the app.</Hint>
      </div>
    </form>
  );
}
