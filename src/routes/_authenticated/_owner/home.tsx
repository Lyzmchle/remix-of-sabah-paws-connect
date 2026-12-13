import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { MapPin, Search, SearchX } from "lucide-react";

import {
  Card,
  EmptyState,
  Field,
  Logo,
  PageSkeleton,
  Photo,
  RouteError,
  RouteNotFound,
  selectClass,
  VerifiedBadge,
} from "@/components/app-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CATEGORIES, CATEGORY_LABELS, formatOpenDays, formatTime, isOpenAt } from "@/lib/domain";
import { pageHead } from "@/lib/head";
import { browseQuery } from "@/lib/queries";
import { cn } from "@/lib/utils";

const KEYS = ["tab", "q", "category", "date", "time"] as const;
type Key = (typeof KEYS)[number];
type Search = Partial<Record<Key, string>>;

function withParam(prev: Search, key: Key, value: string): Search {
  const next: Search = { ...prev };
  if (value) next[key] = value;
  else delete next[key];
  return next;
}

export const Route = createFileRoute("/_authenticated/_owner/home")({
  validateSearch: (s: Record<string, unknown>): Search => {
    const out: Search = {};
    for (const key of KEYS) {
      const value = s[key];
      if (typeof value === "string" && value) out[key] = value;
    }
    return out;
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(browseQuery),
  head: () => pageHead("Home", "Browse pets for adoption and pet businesses in Sabah."),
  pendingComponent: PageSkeleton,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: HomePage,
});

function HomePage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data } = useSuspenseQuery(browseQuery);

  const tab = search.tab === "businesses" ? "businesses" : "pets";
  const q = (search.q ?? "").trim().toLowerCase();
  const category = search.category ?? "";
  const date = search.date ?? "";
  const time = search.time ?? "";
  const hasFilters = !!(q || category || date || time);

  const set = (key: Key, value: string) =>
    void navigate({ to: ".", search: (prev) => withParam(prev, key, value), replace: true });

  const matches = (...texts: string[]) => !q || texts.some((t) => t.toLowerCase().includes(q));

  const listings = data.listings.filter(
    (l) =>
      l.status !== "adopted" &&
      matches(l.name, l.species, l.breed, l.businesses?.name ?? "", l.businesses?.town ?? "") &&
      (!category || l.species.toLowerCase() === category.toLowerCase()) &&
      (!l.businesses || isOpenAt(l.businesses, date, time)),
  );
  const businesses = data.businesses.filter(
    (b) =>
      matches(b.name, b.town, b.description, ...b.services.map((s) => s.name)) &&
      (!category || b.category === category) &&
      isOpenAt(b, date, time),
  );
  const speciesOptions = [...new Set(data.listings.map((l) => l.species))].sort();

  return (
    <div>
      <header className="flex items-center gap-3 px-4 pt-6 pb-4">
        <Logo size={44} />
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">PetConnect</h1>
          <p className="text-sm text-muted-foreground">Pets and pet businesses in Sabah</p>
        </div>
      </header>

      <div className="space-y-4 px-4">
        <div role="tablist" aria-label="What to browse" className="grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1.5">
          {(
            [
              ["pets", "Pets for adoption"],
              ["businesses", "Businesses"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() =>
                void navigate({
                  to: ".",
                  search: (prev) => withParam(withParam(prev, "category", ""), "tab", value === "pets" ? "" : value),
                  replace: true,
                })
              }
              className={cn(
                "h-12 cursor-pointer rounded-xl text-sm font-bold",
                tab === value ? "bg-card text-primary shadow-sm" : "text-muted-foreground",
              )}
            >
              {label}
            </button>
          ))}
        </div>

        <Card className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              type="search"
              aria-label={tab === "pets" ? "Search pets" : "Search businesses"}
              placeholder={tab === "pets" ? "Search by name, breed or town" : "Search by name, service or town"}
              className="pl-10"
              value={search.q ?? ""}
              onChange={(e) => set("q", e.target.value)}
            />
          </div>
          <Field label="Category" htmlFor="filter-category">
            <select
              id="filter-category"
              className={selectClass}
              value={category}
              onChange={(e) => set("category", e.target.value)}
            >
              <option value="">{tab === "pets" ? "All animals" : "All business types"}</option>
              {tab === "pets"
                ? speciesOptions.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))
                : CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
            </select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Open on date" htmlFor="filter-date">
              <Input id="filter-date" type="date" value={date} onChange={(e) => set("date", e.target.value)} />
            </Field>
            <Field label="Open at time" htmlFor="filter-time">
              <Input id="filter-time" type="time" value={time} onChange={(e) => set("time", e.target.value)} />
            </Field>
          </div>
          <p className="text-xs text-muted-foreground">
            Pick a date or time to see only places that are open then.
          </p>
          {hasFilters ? (
            <Button
              variant="outline"
              size="sm"
              className="w-full"
              onClick={() => void navigate({ to: ".", search: tab === "pets" ? {} : { tab }, replace: true })}
            >
              Clear search and filters
            </Button>
          ) : null}
        </Card>

        {tab === "pets" ? (
          listings.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title={hasFilters ? "No pets match" : "No pets listed yet"}
              text={
                hasFilters
                  ? "Try a different search, category, date or time."
                  : "Shelters and shops haven't listed any pets for adoption yet. Check back soon."
              }
            />
          ) : (
            <ul className="grid grid-cols-2 gap-3">
              {listings.map((l, i) => (
                <li key={l.id}>
                  <Link
                    to="/listings/$listingId"
                    params={{ listingId: l.id }}
                    className="block h-full overflow-hidden rounded-3xl border bg-card shadow-sm"
                  >
                    <Photo
                      bucket="listing-photos"
                      value={l.photo_url}
                      alt={`${l.name}, ${l.species}`}
                      className="aspect-square w-full"
                      priority={i < 2}
                    />
                    <div className="space-y-1 p-3">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h2 className="text-lg font-semibold">{l.name}</h2>
                        {l.status === "reserved" ? (
                          <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-accent-foreground">
                            Reserved
                          </span>
                        ) : null}
                      </div>
                      <p className="text-sm text-muted-foreground">
                        {[l.species, l.breed, l.age_text].filter(Boolean).join(" · ")}
                      </p>
                      <p className="truncate text-xs font-semibold text-primary">
                        {l.businesses?.name ?? "PetConnect"}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )
        ) : businesses.length === 0 ? (
          <EmptyState
            icon={SearchX}
            title={hasFilters ? "No businesses match" : "No businesses yet"}
            text={
              hasFilters
                ? "Try a different search, category, date or time."
                : "No pet businesses have joined yet. Check back soon."
            }
          />
        ) : (
          <ul className="space-y-3">
            {businesses.map((b) => (
              <li key={b.id}>
                <Link
                  to="/businesses/$businessId"
                  params={{ businessId: b.id }}
                  className="block rounded-3xl border bg-card p-4 shadow-sm"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
                      {CATEGORY_LABELS[b.category]}
                    </span>
                    {b.verified ? <VerifiedBadge /> : null}
                  </div>
                  <h2 className="mt-2 text-lg font-semibold">{b.name}</h2>
                  <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                    <MapPin className="size-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 truncate">{b.town || "Sabah"}</span>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Open {formatOpenDays(b.open_days)}, {formatTime(b.open_time)}–{formatTime(b.close_time)}
                  </p>
                  <p className="mt-2 text-sm">
                    {b.services.length === 0
                      ? "No services listed yet."
                      : b.services.map((s) => s.name).join(" · ")}
                  </p>
                  <p className="mt-2 text-sm font-bold text-primary">View services and book →</p>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
