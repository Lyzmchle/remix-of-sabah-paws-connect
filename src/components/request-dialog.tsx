import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Field, Hint, selectClass } from "@/components/app-ui";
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
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";
import {
  formatOpenDays,
  formatTime,
  isDuplicateError,
  isOpenAt,
  REQUEST_TYPE_LABELS,
  todayIso,
  type OpeningHours,
} from "@/lib/domain";
import { myPetsQuery } from "@/lib/queries";
import { friendlyMessage } from "@/lib/network";

export type RequestType = keyof typeof REQUEST_TYPE_LABELS;

export interface RequestTarget {
  type: RequestType;
  business: { id: string; name: string } & OpeningHours;
  listing: { id: string; name: string } | null;
  services: { id: string; name: string }[];
  serviceId: string | null;
}

const DUPLICATE = "DUPLICATE";

export function RequestDialog({
  target,
  onClose,
}: {
  target: RequestTarget | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={!!target} onOpenChange={(open) => (open ? undefined : onClose())}>
      <DialogContent>
        {target ? <RequestForm target={target} onClose={onClose} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function RequestForm({ target, onClose }: { target: RequestTarget; onClose: () => void }) {
  const { type, business, listing, services } = target;
  const session = useSession();
  const queryClient = useQueryClient();
  const pets = useQuery({ ...myPetsQuery(session.userId), enabled: type === "appointment" });

  const [serviceId, setServiceId] = useState(target.serviceId ?? services[0]?.id ?? "");
  const [petId, setPetId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  const send = useMutation({
    mutationFn: async () => {
      const { error: err } = await supabase.from("requests").insert({
        owner_id: session.userId,
        business_id: business.id,
        type,
        listing_id: listing?.id ?? null,
        service_id: type === "appointment" && serviceId ? serviceId : null,
        pet_id: type === "appointment" && petId ? petId : null,
        preferred_date: type === "enquiry" || !date ? null : date,
        preferred_time: type === "enquiry" || !time ? null : time,
        notes: notes.trim(),
      });
      if (err) throw new Error(isDuplicateError(err) ? DUPLICATE : friendlyMessage(err));
    },
    onSuccess: async () => {
      toast.success(`Sent to ${business.name}. Track it under Requests.`);
      await queryClient.invalidateQueries({ queryKey: ["requests"] });
      onClose();
    },
    onError: (err) => {
      setError(
        err.message === DUPLICATE
          ? "You've already sent this request and it's still open. Check its status under Requests."
          : `We couldn't send your request. ${err.message}`,
      );
    },
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (send.isPending) return;
    setError(null);
    if (type === "enquiry" && notes.trim().length < 5) {
      return setError("Please write your question so the business can answer it.");
    }
    if (type === "appointment" && (!date || !time)) {
      return setError("Please choose a date and a time for your appointment.");
    }
    if (date && date < todayIso()) return setError("Please choose a date from today onwards.");
    if (type !== "enquiry" && (date || time) && !isOpenAt(business, date, time)) {
      return setError(
        `${business.name} is closed then. It opens ${formatOpenDays(business.open_days)}, ${formatTime(business.open_time)}–${formatTime(business.close_time)}.`,
      );
    }
    send.mutate();
  }

  const dateRequired = type === "appointment";

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <DialogHeader>
        <DialogTitle className="text-xl">{REQUEST_TYPE_LABELS[type]}</DialogTitle>
        <DialogDescription>
          {type === "adoption" && listing
            ? `Ask ${business.name} about adopting ${listing.name}.`
            : type === "appointment"
              ? `Ask ${business.name} for a time that suits you. They will confirm it.`
              : `Send a question to ${business.name}.`}
        </DialogDescription>
      </DialogHeader>

      {type === "appointment" && services.length > 0 ? (
        <Field label="Service" htmlFor="req-service">
          <select
            id="req-service"
            className={selectClass}
            value={serviceId}
            onChange={(e) => setServiceId(e.target.value)}
          >
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </Field>
      ) : null}

      {type === "appointment" ? (
        <Field
          label="Which pet is this for?"
          htmlFor="req-pet"
          hint={
            pets.isLoading
              ? "Loading your pets…"
              : (pets.data?.length ?? 0) === 0
                ? "You haven't added a pet yet. Add one under Pets so a clinic can record vaccinations."
                : "Optional. Choosing a pet lets the business add vaccination records to it."
          }
        >
          <select
            id="req-pet"
            className={selectClass}
            value={petId}
            onChange={(e) => setPetId(e.target.value)}
            disabled={pets.isLoading}
          >
            <option value="">No pet selected</option>
            {(pets.data ?? []).map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.species})
              </option>
            ))}
          </select>
        </Field>
      ) : null}

      {type !== "enquiry" ? (
        <div className="grid grid-cols-2 gap-3">
          <Field label={dateRequired ? "Date" : "Visit date (optional)"} htmlFor="req-date">
            <Input
              id="req-date"
              type="date"
              min={todayIso()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </Field>
          <Field label={dateRequired ? "Time" : "Time (optional)"} htmlFor="req-time">
            <Input id="req-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
      ) : null}

      <Field
        label={type === "enquiry" ? "Your question" : "Notes (optional)"}
        htmlFor="req-notes"
        hint={
          type === "adoption"
            ? "Tell the shelter a little about your home and experience with pets."
            : "Anything the business should know."
        }
      >
        <Textarea
          id="req-notes"
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </Field>

      {error ? (
        <p role="alert" className="rounded-2xl bg-destructive/10 p-3 text-sm font-semibold text-destructive">
          {error}
        </p>
      ) : null}

      <div>
        <Button type="submit" size="lg" className="w-full" disabled={send.isPending}>
          {send.isPending ? "Sending…" : "Send request"}
        </Button>
        <Hint>The business replies by updating the status. You can cancel while it's open.</Hint>
      </div>
    </form>
  );
}
