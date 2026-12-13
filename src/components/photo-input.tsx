import { useEffect, useState } from "react";

import { Photo } from "@/components/app-ui";
import { MAX_PHOTO_BYTES, type PhotoBucket } from "@/lib/photos";

/** Lets the user pick a photo; the parent uploads the chosen file when the form is saved. */
export function PhotoInput({
  id,
  bucket,
  current,
  file,
  onChange,
}: {
  id: string;
  bucket: PhotoBucket;
  current: string | null;
  file: File | null;
  onChange: (file: File | null) => void;
}) {
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-semibold">
        Photo
      </label>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        {preview ? (
          <img src={preview} alt="Chosen photo preview" className="size-20 rounded-2xl object-cover" />
        ) : (
          <Photo bucket={bucket} value={current} alt="Current photo" className="size-20 rounded-2xl" />
        )}
        <input
          id={id}
          type="file"
          accept="image/*"
          className="block w-full min-w-0 text-sm file:mr-3 file:h-11 file:cursor-pointer file:rounded-xl file:border-0 file:bg-primary/10 file:px-4 file:font-semibold file:text-primary"
          onChange={(e) => {
            const picked = e.target.files?.[0] ?? null;
            if (picked && picked.size > MAX_PHOTO_BYTES) {
              setError("That photo is larger than 5 MB. Please choose a smaller one.");
              e.target.value = "";
              onChange(null);
              return;
            }
            setError(null);
            onChange(picked);
          }}
        />
      </div>
      {error ? (
        <p className="text-xs font-semibold text-destructive">{error}</p>
      ) : (
        <p className="text-xs text-muted-foreground">Optional. JPG or PNG, up to 5 MB.</p>
      )}
    </div>
  );
}
