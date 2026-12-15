import { describe, expect, it } from "vitest";
import { aggregateAiUsage, type AiRunRecord, type AiUsageRecord } from "./domain";

const now = new Date("2026-12-15T08:00:00.000Z");
const run: AiRunRecord = { id: "r1", agent_key: "assistant", status: "succeeded", provider: "openai", model_id: "gpt-test", error_code: null, created_at: "2026-12-15T07:00:00Z", started_at: "2026-12-15T07:00:01Z", completed_at: "2026-12-15T07:00:02Z" };
const event: AiUsageRecord = { run_id: "r1", provider: "openai", model_id: "gpt-test", input_tokens: 100, output_tokens: 25, cached_input_tokens: 10, reasoning_tokens: null, estimated_cost_usd: 0.0125, recorded_at: "2026-12-15T07:00:02Z" };

describe("AI usage dashboard aggregation", () => {
  it("totals UTC day/month spend, tokens, active reservations, and status counts", () => {
    const result = aggregateAiUsage({
      usage: [event], runs: [run], reservations: [
        { run_id: "r2", reserved_usd: 0.5, status: "reserved", created_at: "2026-12-15T07:00:00Z", expires_at: "2026-12-15T08:10:00Z" },
        { run_id: "r3", reserved_usd: 1, status: "reserved", created_at: "2026-12-15T06:00:00Z", expires_at: "2026-12-15T07:00:00Z" },
      ],
      configs: [{ agent_key: "assistant", enabled: true, daily_budget_usd: 2, monthly_budget_usd: 20 }],
      ownerBudget: { daily_budget_usd: 5, monthly_budget_usd: 50 }, now, truncated: false,
    });
    expect(result.metrics.todayCost).toBeCloseTo(0.0125);
    expect(result.metrics.monthCost).toBeCloseTo(0.0125);
    expect(result.metrics.todayTokens).toBe(125);
    expect(result.metrics.todayReserved).toBe(0.5);
    expect(result.metrics.activeReservations).toBe(1);
    expect(result.metrics.slotDailyLimits).toBe(2);
    expect(result.statuses.succeeded).toBe(1);
    expect(result.recentRuns[0]?.usage.cost).toBeCloseTo(0.0125);
  });

  it("keeps empty reports at zero and provides a fixed 30-day UTC trend", () => {
    const result = aggregateAiUsage({ usage: [], runs: [], reservations: [], configs: [], ownerBudget: null, now, truncated: true });
    expect(result.metrics.todayCost).toBe(0);
    expect(result.metrics.todayLimit).toBeNull();
    expect(result.trend).toHaveLength(30);
    expect(result.trend.at(-1)?.date).toBe("2026-12-15");
    expect(result.truncated).toBe(true);
  });
});
