import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowLeft } from "lucide-react";

import {
  Card,
  Hint,
  PageSkeleton,
  Photo,
  RouteError,
  RouteNotFound,
  VerifiedBadge,
} from "@/components/app-ui";
import { RequestDialog, type RequestTarget } from "@/components/request-dialog";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/head";
import { businessQuery, listingQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/_owner/listings/$listingId")({
  loader: async ({ context, params }) => {
    const listing = await context.queryClient.ensureQueryData(listingQuery(params.listingId));
    await context.queryClient.ensureQueryData(businessQuery(listing.business_id));
  },
  head: () => pageHead("Pet for adoption", "See this pet's details and send an adoption request."),
  pendingComponent: PageSkeleton,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: ListingPage,
});

function ListingPage() {
  const { listingId } = Route.useParams();
  const { data: listing } = useSuspenseQuery(listingQuery(listingId));
  const { data: business } = useSuspenseQuery(businessQuery(listing.business_id));
  const [target, setTarget] = useState<RequestTarget | null>(null);

  const open = (type: "adoption" | "enquiry") =>
    setTarget({
      type,
      business,
      listing: { id: listing.id, name: listing.name },
      services: [],
      serviceId: null,
    });

  const facts = [
    ["Species", listing.species],
    ["Breed", listing.breed],
    ["Age", listing.age_text],
    ["Gender", listing.gender],
  ].filter(([, value]) => value);

  return (
    <div className="px-4 pt-4">
      <Button asChild variant="ghost" size="sm">
        <Link to="/home">
          <ArrowLeft aria-hidden="true" />
          Back to Home
        </Link>
      </Button>
      <Photo
        bucket="listing-photos"
        value={listing.photo_url}
        alt={`${listing.name}, ${listing.species}`}
        className="mt-3 aspect-square w-full rounded-3xl"
        priority
      />
      <h1 className="mt-4 text-3xl font-semibold">{listing.name}</h1>
      {listing.status !== "available" ? (
        <p className="mt-1 text-sm font-bold text-accent-foreground">
          {listing.status === "reserved" ? "Reserved for another adopter" : "Already adopted"}
        </p>
      ) : null}

      <dl className="mt-4 grid grid-cols-2 gap-3">
        {facts.map(([label, value]) => (
          <div key={label} className="rounded-2xl bg-muted p-3">
            <dt className="text-xs font-semibold text-muted-foreground">{label}</dt>
            <dd className="font-bold">{value}</dd>
          </div>
        ))}
      </dl>

      {listing.description ? <p className="mt-4 text-base">{listing.description}</p> : null}

      <Card className="mt-4">
        <p className="text-xs font-semibold text-muted-foreground">Listed by</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <Link
            to="/businesses/$businessId"
            params={{ businessId: business.id }}
            className="text-lg font-semibold text-primary underline-offset-4 hover:underline"
          >
            {business.name}
          </Link>
          {business.verified ? <VerifiedBadge /> : null}
        </div>
        <p className="text-sm text-muted-foreground">{business.town}</p>
      </Card>

      <div className="mt-5 space-y-4">
        <div>
          <Button
            size="lg"
            className="w-full"
            disabled={listing.status === "adopted"}
            onClick={() => open("adoption")}
          >
            Send adoption request
          </Button>
          <Hint>Tells {business.name} you'd like to adopt {listing.name}. Nothing is final yet.</Hint>
        </div>
        <div>
          <Button size="lg" variant="outline" className="w-full" onClick={() => open("enquiry")}>
            Ask a question
          </Button>
          <Hint>Send an enquiry about {listing.name} before you decide.</Hint>
        </div>
      </div>

      <RequestDialog target={target} onClose={() => setTarget(null)} />
    </div>
  );
}
