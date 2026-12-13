import { describe, expect, it } from "vitest";
import { createExpenseSchema, createInvoiceSchema, recordPaymentSchema } from "./domain";

const invoiceInput = {
  clientId: "11111111-1111-4111-8111-111111111111", issuedOn: "2026-12-13", dueOn: "2026-12-20",
  currencyCode: "PKR", notes: "", itemDescription: "Design services", quantity: "2", unitAmount: "1250.50",
};

describe("finance input validation", () => {
  it("parses invoice money and optional values", () => {
    expect(createInvoiceSchema.parse(invoiceInput)).toMatchObject({ quantity: 2, unitAmount: 1250.5, notes: null });
  });
  it("rejects unsupported currencies, invalid money, and due dates before issue dates", () => {
    expect(createInvoiceSchema.safeParse({ ...invoiceInput, currencyCode: "EUR" }).success).toBe(false);
    expect(createInvoiceSchema.safeParse({ ...invoiceInput, unitAmount: "1.999" }).success).toBe(false);
    expect(createInvoiceSchema.safeParse({ ...invoiceInput, dueOn: "2026-12-01" }).success).toBe(false);
    expect(createInvoiceSchema.safeParse({ ...invoiceInput, quantity: "100000000" }).success).toBe(false);
    expect(createInvoiceSchema.safeParse({ ...invoiceInput, quantity: "101", unitAmount: "9999999999.99" }).success).toBe(false);
  });
  it("rejects nonpositive payments and expenses", () => {
    const payment = { invoiceId: invoiceInput.clientId, amount: "0", paidOn: "2026-12-13", method: "cash", reference: "" };
    const expense = { description: "Hosting", category: "software", amount: "-4", currencyCode: "USD", spentOn: "2026-12-13", notes: "" };
    expect(recordPaymentSchema.safeParse(payment).success).toBe(false);
    expect(createExpenseSchema.safeParse(expense).success).toBe(false);
  });
});
