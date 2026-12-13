import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ClipboardList } from "lucide-react";

import {
  Card,
  EmptyState,
  Hint,
  PageSkeleton,
  RouteError,
  RouteNotFound,
  StatusBadge,
  VerifiedBadge,
} from "@/components/app-ui";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABELS, formatDate, formatTime, REQUEST_TYPE_LABELS } from "@/lib/domain";
import { pageHead } from "@/lib/head";
import {
  myBusinessQuery,
  pendingCountQuery,
  shopListingsQuery,
  shopRequestsQuery,
} from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/_business/dashboard")({
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(myBusinessQuery(context.session.userId)),
      context.queryClient.ensureQueryData(pendingCountQuery(context.businessId)),
      context.queryClient.ensureQueryData(shopRequestsQuery(context.businessId)),
      context.queryClient.ensureQueryData(shopListingsQuery(context.businessId)),
    ]),
  head: () => pageHead("Dashboard", "Your shop's pending requests and listings at a glance."),
  pendingComponent: PageSkeleton,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: DashboardPage,
});

function DashboardPage() {
  const { session, businessId } = Route.useRouteContext();
  const { data: business } = useSuspenseQuery(myBusinessQuery(session.userId));
  const { data: pending } = useSuspenseQuery(pendingCountQuery(businessId));
  const { data: requests } = useSuspenseQuery(shopRequestsQuery(businessId));
  const { data: listings } = useSuspenseQuery(shopListingsQuery(businessId));
  const recent = requests.slice(0, 3);

  return (
    <div className="px-4 pt-6">
      <div className="flex flex-wrap items-center gap-2">
        {business ? (
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary">
            {CATEGORY_LABELS[business.category]}
          </span>
        ) : null}
        {business?.verified ? <VerifiedBadge /> : null}
      </div>
      <h1 className="mt-2 text-2xl font-semibold">{business?.name ?? "Dashboard"}</h1>
      <p className="text-sm text-muted-foreground">Here's what needs your attention today.</p>

      <section className="mt-5 rounded-[2rem] bg-primary p-6 text-primary-foreground shadow-lg">
        <p className="text-sm font-semibold opacity-90">Pending requests</p>
        <p className="font-display text-6xl font-semibold" data-testid="pending-count">
          {pending}
        </p>
        <p className="text-sm opacity-90">
          {pending === 0
            ? "You're all caught up. New requests will show here."
            : pending === 1
              ? "1 request is waiting for your answer."
              : `${pending} requests are waiting for your answer.`}
        </p>
        <Button asChild variant="secondary" className="mt-4 w-full">
          <Link to="/shop-requests" search={{ status: "requested" }}>
            Review pending requests
          </Link>
        </Button>
        <p className="mt-1.5 text-xs opacity-90">Confirm, complete or cancel each one.</p>
      </section>

      <div className="mt-4 grid grid-cols-2 gap-3">
        <Card>
          <p className="text-xs font-semibold text-muted-foreground">Pet listings</p>
          <p className="font-display text-3xl font-semibold">{listings.length}</p>
          <Link to="/shop-listings" className="text-sm font-bold text-primary">
            Manage listings →
          </Link>
        </Card>
        <Card>
          <p className="text-xs font-semibold text-muted-foreground">Services</p>
          <p className="font-display text-3xl font-semibold">{business?.services.length ?? 0}</p>
          <Link to="/shop-profile" className="text-sm font-bold text-primary">
            Edit services →
          </Link>
        </Card>
      </div>

      <h2 className="mt-8 text-xl font-semibold">Latest requests</h2>
      <div className="mt-3 space-y-3">
        {recent.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No requests yet"
            text="When pet owners send adoption requests, enquiries or appointments to your shop, they appear here."
          />
        ) : (
          <>
            {recent.map((r) => (
              <Card key={r.id}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-primary">{REQUEST_TYPE_LABELS[r.type]}</p>
                    <p className="truncate font-semibold">{r.profiles?.full_name || "Pet owner"}</p>
                    <p className="text-sm text-muted-foreground">
                      {r.preferred_date
                        ? `${formatDate(r.preferred_date)} ${formatTime(r.preferred_time)}`
                        : `Sent ${formatDate(r.created_at)}`}
                    </p>
                  </div>
                  <StatusBadge status={r.status} />
                </div>
              </Card>
            ))}
            <div>
              <Button asChild variant="outline" className="w-full">
                <Link to="/shop-requests">See all requests</Link>
              </Button>
              <Hint>Open the full list to update a status or add a vaccination record.</Hint>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
