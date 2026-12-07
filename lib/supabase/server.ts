import { cookies } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

type CookieToSet = { name: string; value: string; options: CookieOptions };

export class SupabaseNotConfiguredError extends Error {
  constructor() {
    super("Supabase environment variables are missing.");
    this.name = "SupabaseNotConfiguredError";
  }
}

export function supabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/**
 * Session-aware client for route handlers. Reads the auth cookies set by the
 * middleware; RLS still applies because we use the anon key, never a service key.
 */
export function createSupabaseServerClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) throw new SupabaseNotConfiguredError();

  const cookieStore = cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: CookieToSet[]) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a render context where cookies are read-only — the
          // middleware refreshes the session instead.
        }
      },
    },
  });
}

export interface AuthenticatedUser {
  id: string;
}

/** Returns the signed-in user, or null when the request is anonymous. */
export async function getAuthenticatedUser(
  client: ReturnType<typeof createSupabaseServerClient>,
): Promise<AuthenticatedUser | null> {
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id };
}
