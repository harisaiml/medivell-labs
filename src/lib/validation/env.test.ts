import { describe, expect, it } from "vitest";
import { hasSupabaseEnv, parseSupabaseEnv } from "./env";

describe("Supabase environment validation", () => {
  it("accepts project URL and publishable key", () => {
    const env = {
      NEXT_PUBLIC_SUPABASE_URL: "https://agency.supabase.co",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_example",
    };

    expect(hasSupabaseEnv(env)).toBe(true);
    expect(parseSupabaseEnv(env).NEXT_PUBLIC_SUPABASE_URL).toBe("https://agency.supabase.co");
  });

  it("rejects missing or malformed public configuration", () => {
    expect(hasSupabaseEnv({})).toBe(false);
    expect(() => parseSupabaseEnv({ NEXT_PUBLIC_SUPABASE_URL: "not-a-url" })).toThrow();
  });
});
