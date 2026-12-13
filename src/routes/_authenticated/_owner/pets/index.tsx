import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Plus } from "lucide-react";

import {
  EmptyState,
  Hint,
  PageHeader,
  PageSkeleton,
  Photo,
  RouteError,
  RouteNotFound,
  VaccineStateBadge,
} from "@/components/app-ui";
import { PetFormDialog } from "@/components/pet-form";
import { Button } from "@/components/ui/button";
import { worstVaccinationState } from "@/lib/domain";
import { pageHead } from "@/lib/head";
import { myPetsQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/_owner/pets/")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(myPetsQuery(context.session.userId)),
  head: () => pageHead("My pets", "Your pet profiles and their vaccination status."),
  pendingComponent: PageSkeleton,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: PetsPage,
});

function PetsPage() {
  const { session } = Route.useRouteContext();
  const { data: pets } = useSuspenseQuery(myPetsQuery(session.userId));
  const [adding, setAdding] = useState(false);

  return (
    <div>
      <PageHeader title="My pets" subtitle="Profiles and vaccination records for your pets." />
      <div className="space-y-4 px-4">
        <div>
          <Button size="lg" className="w-full" onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" />
            Add a pet
          </Button>
          <Hint>Create a profile with name, species, breed, age and photo.</Hint>
        </div>

        {pets.length === 0 ? (
          <EmptyState
            title="No pets yet"
            text="Add your first pet to keep its details and vaccination records in one place."
          />
        ) : (
          <ul className="space-y-3">
            {pets.map((pet) => (
              <li key={pet.id}>
                <Link
                  to="/pets/$petId"
                  params={{ petId: pet.id }}
                  className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-4 rounded-3xl border bg-card p-3 shadow-sm"
                >
                  <Photo
                    bucket="pet-photos"
                    value={pet.photo_path}
                    alt={pet.name}
                    className="size-20 rounded-2xl"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-lg font-semibold">{pet.name}</h2>
                      <VaccineStateBadge
                        state={worstVaccinationState(pet.vaccinations.map((v) => v.next_due_date))}
                      />
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {[
                        pet.species,
                        pet.breed,
                        pet.age_years != null ? `${pet.age_years} yr` : "",
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    <p className="mt-1 text-sm font-bold text-primary">View profile and records →</p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <PetFormDialog open={adding} pet={null} onClose={() => setAdding(false)} />
    </div>
  );
}
