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

export function formatCurrency(amount: number, currency: (typeof currencies)[number]) {
  return new Intl.NumberFormat("en-PK", { style: "currency", currency, maximumFractionDigits: 2 }).format(amount);
}

export function toMinorUnits(value: string | number) {
  const text = String(value);
  const match = /^(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new Error("Invalid monetary amount");
  return BigInt(match[1]) * BigInt(100) + BigInt((match[2] ?? "").padEnd(2, "0") || "0");
}

export function formatMinorCurrency(amount: bigint, currency: (typeof currencies)[number]) {
  const whole = amount / BigInt(100);
  const fraction = (amount % BigInt(100)).toString().padStart(2, "0");
  const parts = new Intl.NumberFormat("en-PK", {
    style: "currency", currency, minimumFractionDigits: 0, maximumFractionDigits: 0,
  }).formatToParts(whole);
  let lastInteger = -1;
  for (let index = 0; index < parts.length; index += 1) if (parts[index].type === "integer") lastInteger = index;
  return parts.map((part, index) => `${part.value}${index === lastInteger ? `.${fraction}` : ""}`).join("");
}

export function minorUnitsToDecimal(amount: bigint) {
  return `${amount / BigInt(100)}.${(amount % BigInt(100)).toString().padStart(2, "0")}`;
}
