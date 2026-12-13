import { useQueryClient } from "@tanstack/react-query";
import { getRouteApi, useNavigate } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

const authenticated = getRouteApi("/_authenticated");

/** The signed-in user, for components rendered under the signed-in area. */
export function useSession() {
  return authenticated.useRouteContext().session;
}

export function useSignOut() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return async () => {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  };
}
