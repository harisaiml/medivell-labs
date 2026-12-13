import { describe, expect, it } from "vitest";
import { convertWonDealSchema, safeExternalUrl, toggleOnboardingItemSchema, updateClientStatusSchema } from "./domain";

describe("client onboarding validation", () => {
  it("accepts only a valid deal UUID for conversion", () => {
    expect(convertWonDealSchema.safeParse({ dealId: "f65e3e54-5926-4809-9cff-6c24cbe80f02" }).success).toBe(true);
    expect(convertWonDealSchema.safeParse({ dealId: "not-a-uuid" }).success).toBe(false);
  });

  it("rejects unknown client lifecycle states", () => {
    expect(updateClientStatusSchema.safeParse({ clientId: "f65e3e54-5926-4809-9cff-6c24cbe80f02", status: "active" }).success).toBe(true);
    expect(updateClientStatusSchema.safeParse({ clientId: "f65e3e54-5926-4809-9cff-6c24cbe80f02", status: "deleted" }).success).toBe(false);
  });

  it("parses checklist completion as a strict form boolean", () => {
    expect(toggleOnboardingItemSchema.parse({
      clientId: "f65e3e54-5926-4809-9cff-6c24cbe80f02",
      itemId: "39380cd4-bdfa-4d60-a2ec-e1d972bbb315",
      completed: "true",
    }).completed).toBe(true);
    expect(toggleOnboardingItemSchema.safeParse({
      clientId: "f65e3e54-5926-4809-9cff-6c24cbe80f02",
      itemId: "39380cd4-bdfa-4d60-a2ec-e1d972bbb315",
      completed: "yes",
    }).success).toBe(false);
  });

  it("allows only HTTP(S) company website links", () => {
    expect(safeExternalUrl("https://example.com/path")).toBe("https://example.com/path");
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(safeExternalUrl("not a URL")).toBeNull();
  });
});
