import { z } from "zod";

const supabaseEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
});

export type SupabaseEnv = z.infer<typeof supabaseEnvSchema>;

export function parseSupabaseEnv(source: Record<string, string | undefined>): SupabaseEnv {
  return supabaseEnvSchema.parse(source);
}

export function hasSupabaseEnv(source: Record<string, string | undefined>): boolean {
  return supabaseEnvSchema.safeParse(source).success;
}
