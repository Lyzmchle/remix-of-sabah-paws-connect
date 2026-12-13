import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

import { PageSkeleton, RouteError } from "@/components/app-ui";
import { BottomNav } from "@/components/bottom-nav";
import { sessionQuery } from "@/lib/queries";

// Signed-in area. The session lives in the browser, so this subtree renders client-side only.
export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context }) => {
    const session = await context.queryClient.fetchQuery(sessionQuery);
    if (!session) {
      context.queryClient.removeQueries({ queryKey: ["session"] });
      throw redirect({ to: "/auth" });
    }
    return { session };
  },
  pendingComponent: PageSkeleton,
  errorComponent: RouteError,
  component: Shell,
});

function Shell() {
  const { session } = Route.useRouteContext();
  return (
    <div className="mx-auto min-h-dvh max-w-xl pb-24">
      <Outlet />
      <BottomNav role={session.role} />
    </div>
  );
}
