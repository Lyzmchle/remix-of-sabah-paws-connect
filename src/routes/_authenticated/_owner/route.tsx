import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";

// Pet owner screens. Business accounts are sent to their dashboard.
export const Route = createFileRoute("/_authenticated/_owner")({
  beforeLoad: ({ context }) => {
    if (context.session.role === "business") throw redirect({ to: "/dashboard" });
  },
  component: () => <Outlet />,
});
