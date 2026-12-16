import { z } from "zod";

export const currencies = ["PKR", "USD", "GBP", "AUD", "CAD"] as const;
export const paymentMethods = ["bank_transfer", "cash", "card", "other"] as const;
export const expenseCategories = ["software", "contractor", "marketing", "operations", "travel", "other"] as const;

const optionalDate = z.union([z.literal(""), z.iso.date()]).transform((value) => value || null);
const optionalText = (max: number) => z.string().trim().max(max).transform((value) => value || null);
const positiveMoney = z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/).transform(Number).pipe(z.number().positive().finite());
const positiveQuantity = z.string().trim().regex(/^\d{1,8}(\.\d{1,2})?$/).transform(Number).pipe(z.number().positive().finite());
const nonNegativeMoney = z.string().trim().regex(/^\d{1,10}(\.\d{1,2})?$/).transform(Number).pipe(z.number().nonnegative().finite());

export const createInvoiceSchema = z.object({
  clientId: z.uuid(), issuedOn: z.iso.date(), dueOn: optionalDate,
  currencyCode: z.enum(currencies), notes: optionalText(2000),
  itemDescription: z.string().trim().min(2).max(240), quantity: positiveQuantity,
  unitAmount: nonNegativeMoney,
})
  .refine(({ issuedOn, dueOn }) => !dueOn || dueOn >= issuedOn, { path: ["dueOn"], message: "Due date must be on or after the issue date." })
  .refine(({ quantity, unitAmount }) => quantity * unitAmount > 0 && quantity * unitAmount <= 999_999_999_999.99, { path: ["unitAmount"], message: "Invoice total must fit the supported amount range." });

export const recordPaymentSchema = z.object({
  invoiceId: z.uuid(), amount: positiveMoney, paidOn: z.iso.date(),
  method: z.enum(paymentMethods), reference: optionalText(160),
});

export const createExpenseSchema = z.object({
  description: z.string().trim().min(2).max(240), category: z.enum(expenseCategories),
  amount: positiveMoney, currencyCode: z.enum(currencies), spentOn: z.iso.date(), notes: optionalText(2000),
});

export const invoiceStatusLabels = { draft: "Draft", sent: "Sent", void: "Void" } as const;
export const paymentMethodLabels: Record<(typeof paymentMethods)[number], string> = {
  bank_transfer: "Bank transfer", cash: "Cash", card: "Card", other: "Other",
};
export const expenseCategoryLabels: Record<(typeof expenseCategories)[number], string> = {
  software: "Software", contractor: "Contractor", marketing: "Marketing", operations: "Operations", travel: "Travel", other: "Other",
};

export function toMinorUnits(value: string | number): bigint {
  const text = typeof value === "number" ? value.toString() : value.trim();
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new TypeError("Expected a non-negative amount with up to two decimal places.");
  const whole = BigInt(match[1]);
  const fraction = BigInt((match[2] ?? "").padEnd(2, "0") || "0");
  return whole * BigInt(100) + fraction;
}

export function formatMinorUnits(amount: bigint, currency: (typeof currencies)[number]) {
  if (amount < BigInt(0)) throw new RangeError("Amount must not be negative.");
  const formatter = new Intl.NumberFormat("en-PK", { style: "currency", currency, maximumFractionDigits: 0 });
  const parts = formatter.formatToParts(amount / BigInt(100));
  const decimal = new Intl.NumberFormat("en-PK", { minimumFractionDigits: 1 })
    .formatToParts(1.1).find((part) => part.type === "decimal")?.value ?? ".";
  const fraction = (amount % BigInt(100)).toString().padStart(2, "0");
  let lastNumberPart = -1;
  for (let index = 0; index < parts.length; index += 1) {
    if (parts[index].type === "integer" || parts[index].type === "group") lastNumberPart = index;
  }
  parts.splice(lastNumberPart + 1, 0, { type: "decimal", value: decimal }, { type: "fraction", value: fraction });
  return parts.map((part) => part.value).join("");
}

export function addMinorUnits(left: bigint, right: bigint) {
  return left + right;
}

type InvoiceLineAmount = { invoice_id: string; line_total: string | number };
type InvoicePaymentAmount = { invoice_id: string; amount: string | number };

export function aggregateInvoiceAmounts(items: InvoiceLineAmount[], payments: InvoicePaymentAmount[]) {
  const amounts = new Map<string, { total: bigint; paid: bigint }>();
  for (const item of items) {
    const invoice = amounts.get(item.invoice_id) ?? { total: BigInt(0), paid: BigInt(0) };
    invoice.total = addMinorUnits(invoice.total, toMinorUnits(item.line_total));
    amounts.set(item.invoice_id, invoice);
  }
  for (const payment of payments) {
    const invoice = amounts.get(payment.invoice_id) ?? { total: BigInt(0), paid: BigInt(0) };
    invoice.paid = addMinorUnits(invoice.paid, toMinorUnits(payment.amount));
    amounts.set(payment.invoice_id, invoice);
  }
  return amounts;
}
