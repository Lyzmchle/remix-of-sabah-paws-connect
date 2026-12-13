import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";
import { friendlyMessage, isNetworkError, OFFLINE_MESSAGE } from "@/lib/network";

function unwrap<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(friendlyMessage(res.error));
  return res.data as NonNullable<T>;
}

/** For single-row lookups, where "no row" is a normal answer. */
function unwrapOne<T>(res: { data: T; error: { message: string } | null }): T {
  if (res.error) throw new Error(friendlyMessage(res.error));
  return res.data;
}

export type AppRole = "owner" | "business";

/** Who is signed in and which side of the app they use. */
export const sessionQuery = queryOptions({
  queryKey: ["session"],
  staleTime: 5 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase.auth.getUser();
    if (error && isNetworkError(error)) throw new Error(OFFLINE_MESSAGE);
    if (!data.user) return null;
    const roles = unwrap(
      await supabase.from("user_roles").select("role").eq("user_id", data.user.id),
    );
    const role: AppRole = roles.some((r) => r.role === "business") ? "business" : "owner";
    return { userId: data.user.id, email: data.user.email ?? "", role };
  },
});

export const browseQuery = queryOptions({
  queryKey: ["browse"],
  queryFn: async () => {
    const [listings, businesses] = await Promise.all([
      supabase
        .from("pet_listings")
        .select("*, businesses(id, name, town, verified, open_days, open_time, close_time)")
        .order("created_at", { ascending: false }),
      supabase
        .from("businesses")
        .select("*, services(id, name, description, price_text)")
        .order("name"),
    ]);
    return { listings: unwrap(listings), businesses: unwrap(businesses) };
  },
});

export const businessQuery = (id: string) =>
  queryOptions({
    queryKey: ["business", id],
    queryFn: async () => {
      const business = unwrapOne(
        await supabase
          .from("businesses")
          .select("*, services(*), pet_listings(*)")
          .eq("id", id)
          .maybeSingle(),
      );
      if (!business) throw notFound();
      return business;
    },
  });

export const listingQuery = (id: string) =>
  queryOptions({
    queryKey: ["listing", id],
    queryFn: async () => {
      const listing = unwrapOne(
        await supabase
          .from("pet_listings")
          .select("*, businesses(id, name, town, phone, verified)")
          .eq("id", id)
          .maybeSingle(),
      );
      if (!listing) throw notFound();
      return listing;
    },
  });

export const myPetsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["pets", userId],
    queryFn: async () =>
      unwrap(
        await supabase
          .from("pets")
          .select("*, vaccinations(next_due_date)")
          .eq("owner_id", userId)
          .order("created_at", { ascending: false }),
      ),
  });

export const petQuery = (id: string) =>
  queryOptions({
    queryKey: ["pet", id],
    queryFn: async () => {
      const pet = unwrapOne(
        await supabase
          .from("pets")
          .select("*, vaccinations(*, businesses(name))")
          .eq("id", id)
          .maybeSingle(),
      );
      if (!pet) throw notFound();
      return pet;
    },
  });

export const myRequestsQuery = (userId: string) =>
  queryOptions({
    queryKey: ["requests", userId],
    queryFn: async () =>
      unwrap(
        await supabase
          .from("requests")
          .select("*, businesses(name), pet_listings(name), services(name), pets(name)")
          .eq("owner_id", userId)
          .order("created_at", { ascending: false }),
      ),
  });

export const profileQuery = (userId: string) =>
  queryOptions({
    queryKey: ["profile", userId],
    queryFn: async () => {
      const profile = unwrapOne(
        await supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      );
      if (!profile) throw new Error("Your profile could not be found.");
      return profile;
    },
  });

export const myBusinessQuery = (userId: string) =>
  queryOptions({
    queryKey: ["my-business", userId],
    queryFn: async () =>
      unwrapOne(
        await supabase
          .from("businesses")
          .select("*, services(*)")
          .eq("owner_id", userId)
          .maybeSingle(),
      ),
  });

export const shopListingsQuery = (businessId: string) =>
  queryOptions({
    queryKey: ["shop-listings", businessId],
    queryFn: async () =>
      unwrap(
        await supabase
          .from("pet_listings")
          .select("*")
          .eq("business_id", businessId)
          .order("created_at", { ascending: false }),
      ),
  });

export const shopRequestsQuery = (businessId: string) =>
  queryOptions({
    queryKey: ["shop-requests", businessId],
    queryFn: async () =>
      unwrap(
        await supabase
          .from("requests")
          .select(
            "*, profiles(full_name, phone), pets(id, name, species, breed), pet_listings(name), services(name)",
          )
          .eq("business_id", businessId)
          .order("created_at", { ascending: false }),
      ),
  });

/** Requests still waiting for the shop's answer, counted by the database. */
export const pendingCountQuery = (businessId: string) =>
  queryOptions({
    queryKey: ["pending-count", businessId],
    queryFn: async () => {
      const { count, error } = await supabase
        .from("requests")
        .select("id", { count: "exact", head: true })
        .eq("business_id", businessId)
        .eq("status", "requested");
      if (error) throw new Error(friendlyMessage(error));
      return count ?? 0;
    },
  });
