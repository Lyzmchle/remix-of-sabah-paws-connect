import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft, Clock, MapPin, Phone } from "lucide-react";

import {
  Card,
  EmptyState,
  Hint,
  PageSkeleton,
  Photo,
  RouteError,
  RouteNotFound,
  VerifiedBadge,
} from "@/components/app-ui";
import { RequestDialog, type RequestTarget } from "@/components/request-dialog";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABELS, formatOpenDays, formatTime } from "@/lib/domain";
import { pageHead } from "@/lib/head";
import { businessQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/_owner/businesses/$businessId")({
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(businessQuery(params.businessId)),
  head: () => pageHead("Pet business", "See this business's services and send a request."),
  pendingComponent: PageSkeleton,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: BusinessPage,
});

function BusinessPage() {
  const { businessId } = Route.useParams();
  const { data: business } = useSuspenseQuery(businessQuery(businessId));
  const [target, setTarget] = useState<RequestTarget | null>(null);

  const services = [...business.services].sort((a, b) => a.name.localeCompare(b.name));
  const listings = business.pet_listings.filter((l) => l.status !== "adopted");
  const base = { business, listing: null, services };

  return (
    <div className="px-4 pt-4">
      <Button asChild variant="ghost" size="sm">
        <Link to="/home" search={{ tab: "businesses" }}>
          <ArrowLeft aria-hidden="true" />
          Back to businesses
        </Link>
      </Button>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
          {CATEGORY_LABELS[business.category]}
        </span>
        {business.verified ? <VerifiedBadge /> : null}
      </div>
      <h1 className="mt-2 text-3xl font-semibold">{business.name}</h1>
      {business.description ? <p className="mt-2 text-base">{business.description}</p> : null}

      <Card className="mt-4 space-y-2 text-sm">
        <p className="flex items-start gap-2">
          <MapPin className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>{[business.address, business.town].filter(Boolean).join(", ") || "Address not added yet"}</span>
        </p>
        <p className="flex items-start gap-2">
          <Clock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            {formatOpenDays(business.open_days)}, {formatTime(business.open_time)}–{formatTime(business.close_time)}
          </span>
        </p>
        <p className="flex items-start gap-2">
          <Phone className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          <span>{business.phone || "Phone not added yet"}</span>
        </p>
      </Card>

      <div className="mt-4">
        <Button
          size="lg"
          variant="outline"
          className="w-full"
          onClick={() => setTarget({ ...base, type: "enquiry", serviceId: null })}
        >
          Send an enquiry
        </Button>
        <Hint>Ask {business.name} a question without booking anything.</Hint>
      </div>

      <h2 className="mt-8 text-xl font-semibold">Services</h2>
      <div className="mt-3 space-y-3">
        {services.length === 0 ? (
          <EmptyState
            title="No services listed yet"
            text="This business hasn't added its services. You can still send an enquiry."
          />
        ) : (
          services.map((s) => (
            <Card key={s.id}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <h3 className="min-w-0 text-lg font-semibold">{s.name}</h3>
                {s.price_text ? (
                  <span className="shrink-0 rounded-full bg-accent px-2.5 py-1 text-xs font-bold text-accent-foreground">
                    {s.price_text}
                  </span>
                ) : null}
              </div>
              {s.description ? <p className="mt-1 text-sm text-muted-foreground">{s.description}</p> : null}
              <Button
                className="mt-3 w-full"
                onClick={() => setTarget({ ...base, type: "appointment", serviceId: s.id })}
              >
                Book appointment
              </Button>
              <Hint>Choose a date and time. The business will confirm it.</Hint>
            </Card>
          ))
        )}
      </div>

      <h2 className="mt-8 text-xl font-semibold">Pets for adoption here</h2>
      <div className="mt-3">
        {listings.length === 0 ? (
          <EmptyState
            title="No pets for adoption"
            text="This business has no pets looking for a home right now."
          />
        ) : (
          <ul className="grid grid-cols-2 gap-3">
            {listings.map((l) => (
              <li key={l.id}>
                <Link
                  to="/listings/$listingId"
                  params={{ listingId: l.id }}
                  className="block overflow-hidden rounded-3xl border bg-card shadow-sm"
                >
                  <Photo
                    bucket="listing-photos"
                    value={l.photo_url}
                    alt={`${l.name}, ${l.species}`}
                    className="aspect-square w-full"
                  />
                  <div className="p-3">
                    <h3 className="text-lg font-semibold">{l.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {[l.species, l.age_text].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      <RequestDialog target={target} onClose={() => setTarget(null)} />
    </div>
  );
}
