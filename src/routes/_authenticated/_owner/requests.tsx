import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { ClipboardList, X } from "lucide-react";
import { toast } from "sonner";

import {
  Card,
  ConfirmButton,
  EmptyState,
  Hint,
  PageHeader,
  PageSkeleton,
  RouteError,
  RouteNotFound,
  StatusBadge,
} from "@/components/app-ui";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { canOwnerCancel, formatDate, formatTime, REQUEST_TYPE_LABELS } from "@/lib/domain";
import { pageHead } from "@/lib/head";
import { myRequestsQuery } from "@/lib/queries";
import { friendlyMessage } from "@/lib/network";

export const Route = createFileRoute("/_authenticated/_owner/requests")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(myRequestsQuery(context.session.userId)),
  head: () => pageHead("My requests", "Track the status of your adoption requests, enquiries and appointments."),
  pendingComponent: PageSkeleton,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: RequestsPage,
});

function RequestsPage() {
  const { session } = Route.useRouteContext();
  const { data: requests } = useSuspenseQuery(myRequestsQuery(session.userId));
  const queryClient = useQueryClient();

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from("requests")
        .update({ status: "cancelled" })
        .eq("id", id)
        .select("id")
        .single();
      if (error) throw new Error(friendlyMessage(error));
    },
    onSuccess: async () => {
      toast.success("Request cancelled.");
      await queryClient.invalidateQueries({ queryKey: ["requests"] });
    },
    onError: (err) => toast.error(`We couldn't cancel this request. ${err.message}`),
  });

  return (
    <div>
      <PageHeader title="My requests" subtitle="Everything you've sent and where it stands." />
      <div className="space-y-3 px-4">
        {requests.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No requests yet"
            text="When you send an adoption request, enquiry or appointment request, it appears here with its status."
            action={
              <Button asChild>
                <Link to="/home">Browse pets and businesses</Link>
              </Button>
            }
          />
        ) : (
          requests.map((r) => (
            <Card key={r.id}>
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-primary">{REQUEST_TYPE_LABELS[r.type]}</p>
                  <h2 className="text-lg font-semibold">
                    {r.pet_listings?.name ?? r.services?.name ?? "General enquiry"}
                  </h2>
                  <p className="text-sm text-muted-foreground">{r.businesses?.name ?? "Business removed"}</p>
                </div>
                <StatusBadge status={r.status} />
              </div>
              <dl className="mt-3 space-y-1 text-sm">
                {r.preferred_date ? (
                  <div className="flex gap-2">
                    <dt className="font-semibold text-muted-foreground">When:</dt>
                    <dd>
                      {formatDate(r.preferred_date)}
                      {r.preferred_time ? `, ${formatTime(r.preferred_time)}` : ""}
                    </dd>
                  </div>
                ) : null}
                {r.pets?.name ? (
                  <div className="flex gap-2">
                    <dt className="font-semibold text-muted-foreground">Pet:</dt>
                    <dd>{r.pets.name}</dd>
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
              {canOwnerCancel(r.status) ? (
                <div className="mt-3">
                  <ConfirmButton
                    label="Cancel request"
                    icon={X}
                    title="Cancel this request?"
                    text="The business will see it as cancelled. You can send a new one later."
                    confirmLabel="Cancel request"
                    disabled={cancel.isPending}
                    onConfirm={() => cancel.mutate(r.id)}
                  />
                  <Hint>You can cancel while the request is Requested or Confirmed.</Hint>
                </div>
              ) : null}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
