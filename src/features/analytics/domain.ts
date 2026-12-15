export type AiUsageRecord = {
  run_id: string;
  provider: string;
  model_id: string;
  input_tokens: number | null;
  output_tokens: number | null;
  cached_input_tokens: number | null;
  reasoning_tokens: number | null;
  estimated_cost_usd: number;
  recorded_at: string;
};

export type AiRunRecord = {
  id: string;
  agent_key: string;
  status: "queued" | "running" | "succeeded" | "failed" | "cancelled";
  provider: string | null;
  model_id: string | null;
  error_code: string | null;
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
};

export type AiReservationRecord = {
  run_id: string;
  reserved_usd: number;
  status: "reserved" | "settled" | "released" | "expired";
  created_at: string;
  expires_at: string;
};

export type AiBudgetConfig = {
  agent_key: string;
  enabled: boolean;
  daily_budget_usd: number | null;
  monthly_budget_usd: number | null;
};

export type AiUsageDashboardData = ReturnType<typeof aggregateAiUsage>;

const dayMs = 86_400_000;

function utcDayStart(value: Date) {
  return Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate());
}

function tokenTotal(record: AiUsageRecord) {
  // Cached input and reasoning tokens are subsets of their input/output totals.
  return (record.input_tokens ?? 0) + (record.output_tokens ?? 0);
}

export function aggregateAiUsage(input: {
  usage: AiUsageRecord[];
  runs: AiRunRecord[];
  reservations: AiReservationRecord[];
  configs: AiBudgetConfig[];
  ownerBudget: { daily_budget_usd: number | null; monthly_budget_usd: number | null } | null;
  now: Date;
  truncated: boolean;
}) {
  const todayStart = utcDayStart(input.now);
  const monthStart = Date.UTC(input.now.getUTCFullYear(), input.now.getUTCMonth(), 1);
  const trendStart = todayStart - 29 * dayMs;
  const activeReservations = input.reservations.filter((item) => item.status === "reserved" && Date.parse(item.expires_at) > input.now.getTime());
  const usageForDay = (item: AiUsageRecord) => Date.parse(item.recorded_at) >= todayStart;
  const usageForMonth = (item: AiUsageRecord) => Date.parse(item.recorded_at) >= monthStart;
  const reservationsForDay = (item: AiReservationRecord) => Date.parse(item.created_at) >= todayStart;
  const reservationsForMonth = (item: AiReservationRecord) => Date.parse(item.created_at) >= monthStart;
  const spend = (records: AiUsageRecord[]) => records.reduce((total, item) => total + Number(item.estimated_cost_usd), 0);
  const reserved = (records: AiReservationRecord[]) => records.reduce((total, item) => total + Number(item.reserved_usd), 0);
  const tokens = (records: AiUsageRecord[]) => records.reduce((total, item) => total + tokenTotal(item), 0);

  const byDay = new Map<string, number>();
  for (let offset = 0; offset < 30; offset += 1) {
    byDay.set(new Date(trendStart + offset * dayMs).toISOString().slice(0, 10), 0);
  }
  const byProviderModel = new Map<string, { provider: string; model: string; cost: number; tokens: number }>();
  for (const item of input.usage) {
    const timestamp = Date.parse(item.recorded_at);
    if (timestamp >= trendStart && timestamp < todayStart + dayMs) {
      const date = new Date(timestamp).toISOString().slice(0, 10);
      byDay.set(date, (byDay.get(date) ?? 0) + Number(item.estimated_cost_usd));
      const key = `${item.provider}:${item.model_id}`;
      const group = byProviderModel.get(key) ?? { provider: item.provider, model: item.model_id, cost: 0, tokens: 0 };
      group.cost += Number(item.estimated_cost_usd);
      group.tokens += tokenTotal(item);
      byProviderModel.set(key, group);
    }
  }

  const recentRuns = input.runs.filter((run) => Date.parse(run.created_at) >= trendStart);
  const statusCounts = { queued: 0, running: 0, succeeded: 0, failed: 0, cancelled: 0 };
  for (const run of recentRuns) statusCounts[run.status] += 1;
  const usageByRun = new Map<string, { cost: number; tokens: number }>();
  for (const item of input.usage) {
    const current = usageByRun.get(item.run_id) ?? { cost: 0, tokens: 0 };
    current.cost += Number(item.estimated_cost_usd);
    current.tokens += tokenTotal(item);
    usageByRun.set(item.run_id, current);
  }

  const dayUsage = input.usage.filter(usageForDay);
  const monthUsage = input.usage.filter(usageForMonth);
  const dayReservations = activeReservations.filter(reservationsForDay);
  const monthReservations = activeReservations.filter(reservationsForMonth);
  return {
    periodLabel: "Last 30 days (UTC)",
    truncated: input.truncated,
    metrics: {
      todayCost: spend(dayUsage), todayReserved: reserved(dayReservations), todayTokens: tokens(dayUsage),
      monthCost: spend(monthUsage), monthReserved: reserved(monthReservations), monthTokens: tokens(monthUsage),
      todayLimit: input.ownerBudget?.daily_budget_usd ?? null,
      monthLimit: input.ownerBudget?.monthly_budget_usd ?? null,
      slotDailyLimits: input.configs.filter((config) => config.enabled).reduce((sum, config) => sum + (config.daily_budget_usd ?? 0), 0),
      slotMonthlyLimits: input.configs.filter((config) => config.enabled).reduce((sum, config) => sum + (config.monthly_budget_usd ?? 0), 0),
      activeReservations: activeReservations.length,
    },
    statuses: statusCounts,
    trend: Array.from(byDay, ([date, cost]) => ({ date, cost })),
    providerModels: Array.from(byProviderModel.values()).sort((a, b) => b.cost - a.cost),
    recentRuns: recentRuns.map((run) => ({ ...run, usage: usageByRun.get(run.id) ?? { cost: 0, tokens: 0 } })),
  };
}
