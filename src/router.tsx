import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // One client per request: a module-level QueryClient leaks cached data between SSR requests.
  // A page that fails to load on a shaky connection tries again twice before showing an error.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: 2, retryDelay: (attempt) => 800 * (attempt + 1) } },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Lets Query own freshness; set caching defaults on the QueryClient, not the router.
    defaultPreloadStaleTime: 0,
    // Show a page's loading skeleton quickly instead of a blank screen.
    defaultPendingMs: 150,
    defaultPendingMinMs: 300,
  });

  return router;
};
