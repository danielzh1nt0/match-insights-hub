import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { isValidUsername, normalizeUsername } from "./username";

export type UsernameSignInResult =
  | { ok: true; accessToken: string; refreshToken: string }
  | { ok: false };

/**
 * Resolves a username to its account on the server and checks the password there, so the
 * email behind a username is never sent to someone who has not proved they own the account.
 * Every failure looks the same to the caller.
 */
export async function signInByUsername(
  username: string,
  password: string,
): Promise<UsernameSignInResult> {
  if (!isValidUsername(username)) return { ok: false };

  const { data: profile } = await supabaseAdmin
    .from("profiles")
    .select("id")
    .eq("username", normalizeUsername(username))
    .maybeSingle();
  if (!profile) return { ok: false };

  const { data: found } = await supabaseAdmin.auth.admin.getUserById(profile.id);
  const email = found.user?.email;
  if (!email) return { ok: false };

  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("Sign-in is not configured");

  const client = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
  });
  const { data, error } = await client.auth.signInWithPassword({ email, password });
  if (error || !data.session) return { ok: false };

  return {
    ok: true,
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
  };
}
