import { supabase } from "@/integrations/supabase/client";
import { friendlyMessage } from "@/lib/network";

export type PhotoBucket = "pet-photos" | "listing-photos";
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** Uploads into the signed-in user's own folder and returns the stored path. */
export async function uploadPhoto(bucket: PhotoBucket, userId: string, file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Please choose an image file.");
  if (file.size > MAX_PHOTO_BYTES) throw new Error("The photo must be smaller than 5 MB.");
  const ext = (file.name.split(".").pop() ?? "jpg").toLowerCase().replace(/[^a-z0-9]/g, "") || "jpg";
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, file, { contentType: file.type });
  if (error) throw new Error(friendlyMessage(error));
  return path;
}
