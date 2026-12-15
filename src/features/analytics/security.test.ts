import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const root = resolve(process.cwd(), "src/features/analytics");
const query = readFileSync(resolve(root, "queries.ts"), "utf8");
const component = readFileSync(resolve(root, "components/ai-usage-dashboard.tsx"), "utf8");

describe("AI usage dashboard security", () => {
  it("authenticates and owner-filters every queried business table with bounded reads", () => {
    expect(query).toMatch(/supabase\.auth\.getUser\(\)/);
    expect(query.match(/\.eq\("owner_id", user\.id\)/g)?.length).toBe(5);
    expect(query).toMatch(/limit\(usageLimit\)/);
    expect(query).toMatch(/limit\(runLimit\)/);
    expect(query).toMatch(/limit\(reservationLimit\)/);
    expect(query).toMatch(/\.gte\("recorded_at", from\)/);
    expect(query).toMatch(/\.gte\("created_at", from\)/);
  });

  it("does not select or render prompts, outputs, input digests, or provider request IDs", () => {
    expect(query).not.toMatch(/summary|input_digest|idempotency_key|provider_request_id|pricing_snapshot/i);
    expect(component).not.toMatch(/input_digest|provider_request_id|pricing_snapshot|raw prompt|raw output/i);
  });
});
