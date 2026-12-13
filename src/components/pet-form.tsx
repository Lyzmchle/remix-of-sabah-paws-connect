import { useState, type FormEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

import { Field, Hint, selectClass } from "@/components/app-ui";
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
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";
import { SPECIES } from "@/lib/domain";
import { uploadPhoto } from "@/lib/photos";
import { friendlyMessage } from "@/lib/network";

export interface EditablePet {
  id: string;
  name: string;
  species: string;
  breed: string;
  age_years: number | null;
  photo_path: string | null;
}

/** `pet` null adds a new pet; a pet edits it. `open` false hides the dialog. */
export function PetFormDialog({
  open,
  pet,
  onClose,
}: {
  open: boolean;
  pet: EditablePet | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => (next ? undefined : onClose())}>
      <DialogContent>{open ? <PetForm pet={pet} onClose={onClose} /> : null}</DialogContent>
    </Dialog>
  );
}

function PetForm({ pet, onClose }: { pet: EditablePet | null; onClose: () => void }) {
  const session = useSession();
  const queryClient = useQueryClient();
  const [name, setName] = useState(pet?.name ?? "");
  const [species, setSpecies] = useState(pet?.species ?? "Dog");
  const [breed, setBreed] = useState(pet?.breed ?? "");
  const [age, setAge] = useState(pet?.age_years != null ? String(pet.age_years) : "");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = useMutation({
    mutationFn: async () => {
      const photoPath = file ? await uploadPhoto("pet-photos", session.userId, file) : null;
      const values = {
        name: name.trim(),
        species,
        breed: breed.trim(),
        age_years: age === "" ? null : Number(age),
        ...(photoPath ? { photo_path: photoPath } : {}),
      };
      const res = pet
        ? await supabase.from("pets").update(values).eq("id", pet.id).select("id").single()
        : await supabase
            .from("pets")
            .insert({ ...values, owner_id: session.userId })
            .select("id")
            .single();
      if (res.error) throw new Error(friendlyMessage(res.error));
    },
    onSuccess: async () => {
      toast.success(pet ? "Pet profile saved." : `${name.trim()} was added to your pets.`);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["pets"] }),
        queryClient.invalidateQueries({ queryKey: ["pet"] }),
      ]);
      onClose();
    },
    onError: (err) => setError(`We couldn't save this pet. ${err.message}`),
  });

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (save.isPending) return;
    setError(null);
    if (!name.trim()) return setError("Please enter your pet's name.");
    const years = age === "" ? null : Number(age);
    if (years !== null && (Number.isNaN(years) || years < 0 || years > 100)) {
      return setError("Please enter an age between 0 and 100 years.");
    }
    save.mutate();
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <DialogHeader>
        <DialogTitle className="text-xl">{pet ? `Edit ${pet.name}` : "Add a pet"}</DialogTitle>
        <DialogDescription>Only you can see your pets, plus any business you book for them.</DialogDescription>
      </DialogHeader>
      <Field label="Name" htmlFor="pet-name">
        <Input id="pet-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Species" htmlFor="pet-species">
          <select
            id="pet-species"
            className={selectClass}
            value={species}
            onChange={(e) => setSpecies(e.target.value)}
          >
            {SPECIES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Age (years)" htmlFor="pet-age">
          <Input
            id="pet-age"
            type="number"
            inputMode="decimal"
            min={0}
            max={100}
            step={0.5}
            value={age}
            onChange={(e) => setAge(e.target.value)}
          />
        </Field>
      </div>
      <Field label="Breed" htmlFor="pet-breed" hint="Optional. For example: Persian, Shih Tzu, mixed.">
        <Input id="pet-breed" maxLength={60} value={breed} onChange={(e) => setBreed(e.target.value)} />
      </Field>
      <PhotoInput
        id="pet-photo"
        bucket="pet-photos"
        current={pet?.photo_path ?? null}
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
          {save.isPending ? "Saving…" : pet ? "Save changes" : "Add pet"}
        </Button>
        <Hint>You can change these details at any time.</Hint>
      </div>
    </form>
  );
}
