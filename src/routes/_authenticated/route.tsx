import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    // getSession, not getUser. getUser makes a network round trip to the auth
    // server on every navigation, and on a Lovable preview the session read
    // underneath it goes through the editor postMessage broker, which waits up
    // to two seconds for a reply (plus a 250 ms retry on the first read). This
    // runs before the route renders anything at all, so the whole app sat
    // blank for it. getSession answers from the in-memory session once it has
    // been read, so navigation stops paying for it.
    //
    // This is still a guard, not the gate: every server function verifies the
    // token itself through requireSupabaseAuth, and the matches backend is
    // read-only, so a stale JWT here cannot reach data it should not.
    const { data, error } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (error || !user) {
      throw redirect({ to: "/signin", search: { redirect: location.href } });
    }
    return { user };
  },
  component: () => <Outlet />,
});
