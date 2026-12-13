import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Pencil, Syringe, Trash2 } from "lucide-react";
import { toast } from "sonner";

import {
  Card,
  ConfirmButton,
  EmptyState,
  Hint,
  PageSkeleton,
  Photo,
  RouteError,
  RouteNotFound,
  VaccineBadge,
} from "@/components/app-ui";
import { PetFormDialog } from "@/components/pet-form";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/domain";
import { pageHead } from "@/lib/head";
import { petQuery } from "@/lib/queries";
import { friendlyMessage } from "@/lib/network";

export const Route = createFileRoute("/_authenticated/_owner/pets/$petId")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(petQuery(params.petId)),
  head: () => pageHead("Pet profile", "Your pet's details and vaccination records."),
  pendingComponent: PageSkeleton,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: PetPage,
});

function PetPage() {
  const { petId } = Route.useParams();
  const { data: pet } = useSuspenseQuery(petQuery(petId));
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(false);

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("pets").delete().eq("id", pet.id);
      if (error) throw new Error(friendlyMessage(error));
    },
    onSuccess: async () => {
      toast.success(`${pet.name}'s profile was deleted.`);
      await navigate({ to: "/pets", replace: true });
      queryClient.removeQueries({ queryKey: ["pet", pet.id] });
      await queryClient.invalidateQueries({ queryKey: ["pets"] });
    },
    onError: (err) => toast.error(`We couldn't delete this pet. ${err.message}`),
  });

  const records = [...pet.vaccinations].sort((a, b) => b.date_given.localeCompare(a.date_given));

  return (
    <div className="px-4 pt-4">
      <Button asChild variant="ghost" size="sm">
        <Link to="/pets">
          <ArrowLeft aria-hidden="true" />
          Back to my pets
        </Link>
      </Button>

      <div className="mt-3 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4">
        <Photo bucket="pet-photos" value={pet.photo_path} alt={pet.name} className="size-28 rounded-3xl" priority />
        <div className="min-w-0">
          <h1 className="text-3xl font-semibold">{pet.name}</h1>
          <p className="text-sm text-muted-foreground">
            {[pet.species, pet.breed, pet.age_years != null ? `${pet.age_years} years old` : ""]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
          <Pencil aria-hidden="true" />
          Edit pet
        </Button>
        <ConfirmButton
          label="Delete pet"
          icon={Trash2}
          title={`Delete ${pet.name}?`}
          text="This removes the profile and its vaccination records for good."
          confirmLabel="Delete pet"
          disabled={remove.isPending}
          onConfirm={() => remove.mutate()}
        />
      </div>
      <Hint>Edit to change the name, breed, age or photo.</Hint>

      <h2 className="mt-8 text-xl font-semibold">Vaccination records</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Added by the clinic or business you visit. “Due soon” means the next dose is within 30 days.
      </p>
      <div className="mt-3 space-y-3">
        {records.length === 0 ? (
          <EmptyState
            icon={Syringe}
            title="No vaccination records yet"
            text={`Choose ${pet.name} when you book an appointment, and the business can add records here after your visit.`}
            action={
              <Button asChild>
                <Link to="/home" search={{ tab: "businesses", category: "clinic" }}>
                  Find a clinic
                </Link>
              </Button>
            }
          />
        ) : (
          records.map((v) => (
            <Card key={v.id}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <h3 className="min-w-0 text-lg font-semibold">{v.vaccine_name}</h3>
                <VaccineBadge nextDueDate={v.next_due_date} />
              </div>
              <dl className="mt-2 grid grid-cols-2 gap-2 text-sm">
                <div>
                  <dt className="text-xs font-semibold text-muted-foreground">Given</dt>
                  <dd className="font-bold">{formatDate(v.date_given)}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold text-muted-foreground">Next due</dt>
                  <dd className="font-bold">{v.next_due_date ? formatDate(v.next_due_date) : "Not set"}</dd>
                </div>
              </dl>
              {v.businesses?.name ? (
                <p className="mt-2 text-xs text-muted-foreground">Recorded by {v.businesses.name}</p>
              ) : null}
              {v.notes ? <p className="mt-1 text-sm">{v.notes}</p> : null}
            </Card>
          ))
        )}
      </div>

      <PetFormDialog open={editing} pet={pet} onClose={() => setEditing(false)} />
    </div>
  );
}
