import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { aggregateAiUsage, type AiBudgetConfig, type AiReservationRecord, type AiRunRecord, type AiUsageRecord } from "./domain";

const usageLimit = 1000;
const runLimit = 500;
const reservationLimit = 1000;
const dayMs = 86_400_000;

export async function loadAiUsageDashboard(now = new Date()) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const todayStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const monthStart = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1);
  const thirtyDayStart = todayStart - 29 * dayMs;
  const from = new Date(Math.min(monthStart, thirtyDayStart)).toISOString();
  const nowIso = now.toISOString();
  const [usageResult, runsResult, reservationsResult, configResult, budgetResult] = await Promise.all([
    supabase.from("ai_usage_events").select("run_id, provider, model_id, input_tokens, output_tokens, cached_input_tokens, reasoning_tokens, estimated_cost_usd, recorded_at", { count: "exact" })
      .eq("owner_id", user.id).gte("recorded_at", from).order("recorded_at", { ascending: false }).limit(usageLimit),
    supabase.from("ai_agent_runs").select("id, agent_key, status, provider, model_id, error_code, created_at, started_at, completed_at", { count: "exact" })
      .eq("owner_id", user.id).gte("created_at", from).order("created_at", { ascending: false }).limit(runLimit),
    supabase.from("ai_budget_reservations").select("run_id, reserved_usd, status, created_at, expires_at", { count: "exact" })
      .eq("owner_id", user.id).eq("status", "reserved").gt("expires_at", nowIso).order("created_at", { ascending: false }).limit(reservationLimit),
    supabase.from("ai_agent_configs").select("agent_key, enabled, daily_budget_usd, monthly_budget_usd").eq("owner_id", user.id).limit(4),
    supabase.from("ai_owner_budgets").select("daily_budget_usd, monthly_budget_usd").eq("owner_id", user.id).maybeSingle(),
  ]);

  const failed = usageResult.error || runsResult.error || reservationsResult.error || configResult.error || budgetResult.error;
  if (failed) {
    return { dashboard: null, error: "Could not load AI usage records. Try again." };
  }
  const truncated = (usageResult.count ?? 0) > usageLimit || (runsResult.count ?? 0) > runLimit || (reservationsResult.count ?? 0) > reservationLimit;
  return {
    dashboard: aggregateAiUsage({
      usage: (usageResult.data ?? []) as AiUsageRecord[],
      runs: (runsResult.data ?? []) as AiRunRecord[],
      reservations: (reservationsResult.data ?? []) as AiReservationRecord[],
      configs: (configResult.data ?? []) as AiBudgetConfig[],
      ownerBudget: budgetResult.data,
      now,
      truncated,
    }),
    error: null,
  };
}
