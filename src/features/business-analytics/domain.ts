export const pipelineStages = ["new_lead", "qualified", "contacted", "interested", "meeting_booked", "proposal_sent", "negotiation", "won", "lost"] as const;
export type PipelineStage = (typeof pipelineStages)[number];
export const pipelineStageLabels: Record<PipelineStage, string> = {
  new_lead: "New lead", qualified: "Qualified", contacted: "Contacted", interested: "Interested",
  meeting_booked: "Meeting booked", proposal_sent: "Proposal sent", negotiation: "Negotiation", won: "Won", lost: "Lost",
};
export const reportCurrencies = ["PKR", "USD", "GBP", "AUD", "CAD"] as const;
export type ReportCurrency = (typeof reportCurrencies)[number];

export type ReportingPeriod = { timezone: string; currentDate: string; months: string[]; startDate: string };

function localDate(date: Date, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const part = (type: string) => parts.find((item) => item.type === type)?.value;
  const year = part("year");
  const month = part("month");
  const day = part("day");
  if (!year || !month || !day) throw new Error("Could not determine the reporting date");
  return `${year}-${month}-${day}`;
}

export function getReportingPeriod(now: Date, requestedTimezone: string | null | undefined): ReportingPeriod {
  let timezone = requestedTimezone || "UTC";
  let currentDate: string;
  try {
    currentDate = localDate(now, timezone);
  } catch {
    timezone = "UTC";
    currentDate = localDate(now, timezone);
  }
  const [year, month] = currentDate.slice(0, 7).split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, index) => {
    const date = new Date(Date.UTC(year, month - 1 - (11 - index), 1));
    return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
  });
  return { timezone, currentDate, months, startDate: `${months[0]}-01` };
}

export function toMinorUnits(value: number | string) {
  const text = String(value);
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new Error("Invalid monetary amount");
  return BigInt(match[1]) * BigInt(100) + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
}

export function formatMinorCurrency(amount: bigint, currency: ReportCurrency) {
  const whole = amount / BigInt(100);
  const fraction = (amount % BigInt(100)).toString().padStart(2, "0");
  const parts = new Intl.NumberFormat("en-PK", { style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 0 }).formatToParts(whole);
  let lastInteger = -1;
  for (let index = 0; index < parts.length; index += 1) if (parts[index].type === "integer") lastInteger = index;
  return parts.map((part, index) => `${part.value}${index === lastInteger ? `.${fraction}` : ""}`).join("");
}

export function createBusinessAnalyticsAccumulator(period: ReportingPeriod) {
  const pipeline = new Map<string, { stage: PipelineStage; currencyCode: ReportCurrency; count: number; amountMinor: bigint }>();
  const cash = new Map<string, { month: string; currencyCode: ReportCurrency; paidMinor: bigint; expenseMinor: bigint }>();
  const monthSet = new Set(period.months);

  function addDeal(deal: { stage: PipelineStage; amount: number; currency_code: ReportCurrency }) {
    const key = `${deal.stage}:${deal.currency_code}`;
    const group = pipeline.get(key) ?? { stage: deal.stage, currencyCode: deal.currency_code, count: 0, amountMinor: BigInt(0) };
    group.count += 1;
    group.amountMinor += toMinorUnits(deal.amount);
    pipeline.set(key, group);
  }

  const getMonth = (month: string, currencyCode: ReportCurrency) => {
    const key = `${month}:${currencyCode}`;
    const row = cash.get(key) ?? { month, currencyCode, paidMinor: BigInt(0), expenseMinor: BigInt(0) };
    cash.set(key, row);
    return row;
  };

  function addPaymentMinor(month: string, currencyCode: ReportCurrency, amountMinor: bigint) {
    if (monthSet.has(month)) getMonth(month, currencyCode).paidMinor += amountMinor;
  }

  function addExpense(expense: { spent_on: string; amount: number; currency_code: ReportCurrency }) {
    const month = expense.spent_on.slice(0, 7);
    if (monthSet.has(month)) getMonth(month, expense.currency_code).expenseMinor += toMinorUnits(expense.amount);
  }

  function finish() {
    const cashCurrencies = [...new Set([...cash.values()].map((row) => row.currencyCode))].sort((a, b) => a.localeCompare(b));
    const monthly = period.months.flatMap((month) => cashCurrencies.map((currencyCode) => {
      const row = cash.get(`${month}:${currencyCode}`) ?? { paidMinor: BigInt(0), expenseMinor: BigInt(0) };
      return { month, currencyCode, paidMinor: row.paidMinor.toString(), expenseMinor: row.expenseMinor.toString() };
    }));
    const totals = new Map<ReportCurrency, { paidMinor: bigint; expenseMinor: bigint }>();
    for (const row of cash.values()) {
      const total = totals.get(row.currencyCode) ?? { paidMinor: BigInt(0), expenseMinor: BigInt(0) };
      total.paidMinor += row.paidMinor;
      total.expenseMinor += row.expenseMinor;
      totals.set(row.currencyCode, total);
    }
    return {
      period,
      pipeline: [...pipeline.values()]
        .sort((a, b) => pipelineStages.indexOf(a.stage) - pipelineStages.indexOf(b.stage) || a.currencyCode.localeCompare(b.currencyCode))
        .map((row) => ({ ...row, amountMinor: row.amountMinor.toString() })),
      monthly,
      totals: [...totals.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([currencyCode, values]) => ({ currencyCode, paidMinor: values.paidMinor.toString(), expenseMinor: values.expenseMinor.toString() })),
    };
  }

  return { addDeal, addExpense, addPaymentMinor, finish };
}

export function aggregateBusinessAnalytics(input: {
  period: ReportingPeriod;
  deals: Array<{ stage: PipelineStage; amount: number; currency_code: ReportCurrency }>;
  payments: Array<{ paid_on: string; amount: number; currency_code: ReportCurrency }>;
  expenses: Array<{ spent_on: string; amount: number; currency_code: ReportCurrency }>;
}) {
  const report = createBusinessAnalyticsAccumulator(input.period);
  for (const deal of input.deals) report.addDeal(deal);
  for (const payment of input.payments) report.addPaymentMinor(payment.paid_on.slice(0, 7), payment.currency_code, toMinorUnits(payment.amount));
  for (const expense of input.expenses) report.addExpense(expense);
  return report.finish();
}
