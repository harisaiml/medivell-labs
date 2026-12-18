import { describe, expect, it } from "vitest";
import { createWebsitePageSchema, isSafeWebsiteUrl } from "./domain";

const validPage = {
  name: "Agency homepage", url: "https://medivell.example/home", pageType: "website", status: "published",
  campaign: "Launch", notes: "Review the headline", lastReviewedOn: "2026-12-18",
};

describe("website page validation", () => {
  it("accepts an HTTP(S) page and trims optional values", () => {
    const parsed = createWebsitePageSchema.parse({ ...validPage, name: "  Agency homepage  ", campaign: "  " });
    expect(parsed.name).toBe("Agency homepage");
    expect(parsed.campaign).toBeNull();
  });

  it.each(["javascript:alert(1)", "data:text/html,unsafe", "not a URL", "https://"])("rejects unsafe or malformed URL %s", (url) => {
    expect(createWebsitePageSchema.safeParse({ ...validPage, url }).success).toBe(false);
  });

  it("only considers HTTP and HTTPS links safe to open", () => {
    expect(isSafeWebsiteUrl("https://example.com/path")).toBe(true);
    expect(isSafeWebsiteUrl("http://example.com")).toBe(true);
    expect(isSafeWebsiteUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeWebsiteUrl("https://user:secret@example.com")).toBe(false);
  });

  it("enforces status and field limits", () => {
    expect(createWebsitePageSchema.safeParse({ ...validPage, status: "live" }).success).toBe(false);
    expect(createWebsitePageSchema.safeParse({ ...validPage, name: "x" }).success).toBe(false);
    expect(createWebsitePageSchema.safeParse({ ...validPage, notes: "x".repeat(2001) }).success).toBe(false);
    expect(createWebsitePageSchema.safeParse({ ...validPage, lastReviewedOn: "2026-02-30" }).success).toBe(false);
  });
});
