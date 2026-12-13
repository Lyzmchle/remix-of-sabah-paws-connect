import { createFileRoute } from "@tanstack/react-router";

import { AccountCard } from "@/components/account-card";
import { PageHeader, PageSkeleton, RouteError, RouteNotFound } from "@/components/app-ui";
import { pageHead } from "@/lib/head";
import { profileQuery } from "@/lib/queries";

export const Route = createFileRoute("/_authenticated/_owner/profile")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(profileQuery(context.session.userId)),
  head: () => pageHead("Profile", "Your PetConnect account details."),
  pendingComponent: PageSkeleton,
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: ProfilePage,
});

function ProfilePage() {
  return (
    <div>
      <PageHeader title="Profile" subtitle="Pet Owner account" />
      <div className="px-4">
        <AccountCard />
      </div>
    </div>
  );
}
