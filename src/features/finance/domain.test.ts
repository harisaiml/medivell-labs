import { describe, expect, it } from "vitest";
import { addMinorUnits, aggregateInvoiceAmounts, createExpenseSchema, createInvoiceSchema, formatMinorUnits, recordPaymentSchema, toMinorUnits } from "./domain";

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
  it("converts decimal amounts to exact minor units within the supported range", () => {
    expect(toMinorUnits("0.10")).toBe(BigInt(10));
    expect(toMinorUnits("0.2")).toBe(BigInt(20));
    expect(toMinorUnits(999999999999.99)).toBe(BigInt("99999999999999"));
    expect(() => toMinorUnits("1.001")).toThrow();
    expect(() => toMinorUnits("-1.00")).toThrow();
    expect(toMinorUnits("90071992547409.92")).toBe(BigInt("9007199254740992"));
    expect(addMinorUnits(BigInt(Number.MAX_SAFE_INTEGER), BigInt(1))).toBe(BigInt("9007199254740992"));
    expect(formatMinorUnits(BigInt(1299), "USD")).toContain("12.99");
    expect(formatMinorUnits(BigInt("9007199254740992"), "USD").replace(/\D/g, ""))
      .toBe("9007199254740992");
  });
  it("aggregates invoice lines and partial payments without floating-point drift", () => {
    const amounts = aggregateInvoiceAmounts(
      [
        { invoice_id: "invoice-1", line_total: "0.10" },
        { invoice_id: "invoice-1", line_total: "0.20" },
        { invoice_id: "invoice-2", line_total: 1250.55 },
      ],
      [
        { invoice_id: "invoice-1", amount: "0.10" },
        { invoice_id: "invoice-1", amount: "0.20" },
        { invoice_id: "invoice-2", amount: "1250.50" },
      ],
    );
    expect(amounts.get("invoice-1")).toEqual({ total: BigInt(30), paid: BigInt(30) });
    expect(amounts.get("invoice-2")).toEqual({ total: BigInt(125055), paid: BigInt(125050) });
    expect(amounts.get("invoice-2")!.total - amounts.get("invoice-2")!.paid).toBe(BigInt(5));
  });
});
