import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ClipboardList, Syringe } from "lucide-react";
import { toast } from "sonner";

import {
  Card,
  EmptyState,
  Field,
  Hint,
  PageHeader,
  PageSkeleton,
  RouteError,
  RouteNotFound,
  selectClass,
  StatusBadge,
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
import {
  formatDate,
  formatTime,
  REQUEST_STATUSES,
  REQUEST_TYPE_LABELS,
  STATUS_LABELS,
  todayIso,
  type RequestStatus,
} from "@/lib/domain";
import { pageHead } from "@/lib/head";
import { shopRequestsQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";
import { friendlyMessage } from "@/lib/network";

export const Route = createFileRoute("/_authenticated/_business/shop-requests")({
  validateSearch: (s: Record<string, unknown>): { status?: string } => {
    const status = s["status"];
    return typeof status === "string" && status ? { status } : {};
  },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(shopRequestsQuery(context.businessId)),
  head: () => pageHead("Incoming requests", "Requests pet owners sent to your shop."),
  pendingComponent: PageSkeleton,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: ShopRequestsPage,
});

interface VaccinePet {
  id: string;
  name: string;
}

function isStatus(value: string): value is RequestStatus {
  return (REQUEST_STATUSES as readonly string[]).includes(value);
}

function ShopRequestsPage() {
  const { businessId } = Route.useRouteContext();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const { data: requests } = useSuspenseQuery(shopRequestsQuery(businessId));
  const [vaccinePet, setVaccinePet] = useState<VaccinePet | null>(null);

  const filter = search.status && isStatus(search.status) ? search.status : null;
  const shown = filter ? requests.filter((r) => r.status === filter) : requests;

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: RequestStatus }) => {
      const { error } = await supabase
        .from("requests")
        .update({ status })
        .eq("id", id)
        .select("id")
        .single();
      if (error) throw new Error(friendlyMessage(error));
      return status;
    },
    onSuccess: async (status) => {
      toast.success(`Status changed to ${STATUS_LABELS[status]}.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["shop-requests"] }),
        queryClient.invalidateQueries({ queryKey: ["pending-count"] }),
      ]);
    },
    onError: (err) => toast.error(`We couldn't update the status. ${err.message}`),
  });

  return (
    <div>
      <PageHeader title="Incoming requests" subtitle="Only requests sent to your shop appear here." />
      <div className="space-y-4 px-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by status">
          {([null, ...REQUEST_STATUSES] as const).map((value) => (
            <button
              key={value ?? "all"}
              type="button"
              aria-pressed={filter === value}
              onClick={() => void navigate({ to: ".", search: value ? { status: value } : {}, replace: true })}
              className={cn(
                "h-11 cursor-pointer rounded-full border px-4 text-sm font-bold",
                filter === value
                  ? "border-primary bg-primary text-primary-foreground"
                  : "bg-card text-muted-foreground",
              )}
            >
              {value ? STATUS_LABELS[value] : "All"}
            </button>
          ))}
        </div>

        {shown.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title={filter ? `No ${STATUS_LABELS[filter].toLowerCase()} requests` : "No requests yet"}
            text={
              filter
                ? "Choose another status above to see the rest."
                : "When pet owners send a request to your shop, it appears here."
            }
          />
        ) : (
          shown.map((r) => (
            <Card key={r.id}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-primary">{REQUEST_TYPE_LABELS[r.type]}</p>
                  <h2 className="text-lg font-semibold">
                    {r.pet_listings?.name ?? r.services?.name ?? "General enquiry"}
                  </h2>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <dl className="mt-3 space-y-1 text-sm">
                <div className="flex gap-2">
                  <dt className="font-semibold text-muted-foreground">From:</dt>
                  <dd className="min-w-0 break-words">
                    {r.profiles?.full_name || "Pet owner"}
                    {r.profiles?.phone ? ` · ${r.profiles.phone}` : ""}
                  </dd>
                </div>
                {r.preferred_date ? (
                  <div className="flex gap-2">
                    <dt className="font-semibold text-muted-foreground">When:</dt>
                    <dd>
                      {formatDate(r.preferred_date)}
                      {r.preferred_time ? `, ${formatTime(r.preferred_time)}` : ""}
                    </dd>
                  </div>
                ) : null}
                {r.pets ? (
                  <div className="flex gap-2">
                    <dt className="font-semibold text-muted-foreground">Pet:</dt>
                    <dd>
                      {r.pets.name} ({[r.pets.species, r.pets.breed].filter(Boolean).join(", ")})
                    </dd>
                  </div>
                ) : null}
                {r.notes ? (
                  <div className="flex gap-2">
                    <dt className="font-semibold text-muted-foreground">Notes:</dt>
                    <dd className="min-w-0 break-words">{r.notes}</dd>
                  </div>
                ) : null}
                <div className="flex gap-2">
                  <dt className="font-semibold text-muted-foreground">Sent:</dt>
                  <dd>{formatDate(r.created_at)}</dd>
                </div>
              </dl>

              <div className="mt-4">
                <Field
                  label="Update status"
                  htmlFor={`status-${r.id}`}
                  hint="The pet owner sees the new status straight away."
                >
                  <select
                    id={`status-${r.id}`}
                    className={selectClass}
                    value={r.status}
                    disabled={setStatus.isPending}
                    onChange={(e) => {
                      if (isStatus(e.target.value)) setStatus.mutate({ id: r.id, status: e.target.value });
                    }}
                  >
                    {REQUEST_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABELS[s]}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              {r.pets ? (
                <div className="mt-3">
                  <Button
                    variant="outline"
                    className="w-full"
                    onClick={() => setVaccinePet({ id: r.pets?.id ?? "", name: r.pets?.name ?? "" })}
                  >
                    <Syringe aria-hidden="true" />
                    Add vaccination record
                  </Button>
                  <Hint>Saves to {r.pets.name}'s profile, where the owner can see it.</Hint>
                </div>
              ) : null}
            </Card>
          ))
        )}
      </div>

      <Dialog open={!!vaccinePet} onOpenChange={(open) => (open ? undefined : setVaccinePet(null))}>
        <DialogContent>
          {vaccinePet ? (
            <VaccinationForm pet={vaccinePet} businessId={businessId} onClose={() => setVaccinePet(null)} />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function VaccinationForm({
  pet,
  businessId,
  onClose,
}: {
  pet: VaccinePet;
  businessId: string;
  onClose: () => void;
}) {
  const [vaccine, setVaccine] = useState("");
  const [given, setGiven] = useState(todayIso());
  const [nextDue, setNextDue] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      const { error: err } = await supabase
        .from("vaccinations")
        .insert({
          pet_id: pet.id,
          business_id: businessId,
          vaccine_name: vaccine.trim(),
          date_given: given,
          next_due_date: nextDue || null,
          notes: notes.trim(),
        })
        .select("id")
        .single();
      if (err) throw new Error(friendlyMessage(err));
    },
    onSuccess: () => {
      toast.success(`Vaccination record added for ${pet.name}.`);
      onClose();
    },
    onError: (err) => setError(`We couldn't save this record. ${err.message}`),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (save.isPending) return;
    setError(null);
    if (!vaccine.trim()) return setError("Please enter the vaccine name.");
    if (!given) return setError("Please enter the date the vaccine was given.");
    if (given > todayIso()) return setError("The date given can't be in the future.");
    if (nextDue && nextDue <= given) return setError("The next due date must be after the date given.");
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <DialogHeader>
        <DialogTitle className="text-xl">Add vaccination for {pet.name}</DialogTitle>
        <DialogDescription>The owner will see this record on their pet's profile.</DialogDescription>
      </DialogHeader>
      <Field label="Vaccine name" htmlFor="v-name" hint="For example: Rabies, FVRCP, DHPP.">
        <Input id="v-name" maxLength={80} value={vaccine} onChange={(e) => setVaccine(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Date given" htmlFor="v-given">
          <Input id="v-given" type="date" max={todayIso()} value={given} onChange={(e) => setGiven(e.target.value)} />
        </Field>
        <Field label="Next due date" htmlFor="v-due" hint="Optional.">
          <Input id="v-due" type="date" value={nextDue} onChange={(e) => setNextDue(e.target.value)} />
        </Field>
      </div>
      <Field label="Notes" htmlFor="v-notes" hint="Optional. Batch number or anything the owner should know.">
        <Textarea id="v-notes" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      {error ? (
        <p role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}
      <div>
        <Button type="submit" size="lg" className="w-full" disabled={save.isPending}>
          {save.isPending ? "Saving…" : "Save vaccination record"}
        </Button>
        <Hint>The owner gets a “Due soon” badge 30 days before the next due date.</Hint>
      </div>
    </form>
  );
}
