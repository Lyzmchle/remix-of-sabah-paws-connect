import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { RouteError } from "@/components/app-ui";
import { myBusinessQuery } from "@/lib/queries";

// Pet business screens. Every child gets the id of the signed-in account's own shop.
export const Route = createFileRoute("/_authenticated/_business")({
  beforeLoad: async ({ context }) => {
    if (context.session.role !== "business") throw redirect({ to: "/home" });
    const business = await context.queryClient.ensureQueryData(
      myBusinessQuery(context.session.userId),
    );
    if (!business) throw new Error("No shop is linked to this account yet.");
    return { businessId: business.id };
  },
  errorComponent: RouteError,
  component: () => <Outlet />,
});
