import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ getUser: vi.fn(), rpc: vi.fn(), revalidate: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser }, rpc: mocks.rpc }),
}));
vi.mock("next/cache", () => ({ revalidatePath: mocks.revalidate }));
import { saveSalesEntryAction } from "./actions";

function linkForm(url: string) {
  const form = new FormData();
  form.set("title", "Sales video");
  form.set("type", "Loom video");
  form.set("notes", "Follow up");
  form.set("url", url);
  return form;
}

describe("Sales Ops entry actions", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: "owner" } }, error: null });
    mocks.rpc.mockResolvedValue({ error: null });
  });
  it("saves a validated link and refreshes the library", async () => {
    const result = await saveSalesEntryAction(linkForm("https://loom.com/share/123"));
    expect(result.success).toBeTruthy();
    expect(mocks.rpc).toHaveBeenCalledWith("save_sales_ops_entry", expect.objectContaining({
      p_title: "Sales video", p_type: "Loom video", p_url: "https://loom.com/share/123", p_label_ids: [], p_update: false,
    }));
    expect(mocks.revalidate).toHaveBeenCalledWith("/sales-ops");
  });
  it("does not save invalid links or expired sessions", async () => {
    expect((await saveSalesEntryAction(linkForm("file:///tmp/a"))).error).toBeTruthy();
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: new Error("expired") });
    expect((await saveSalesEntryAction(linkForm("https://loom.com/share/123"))).error).toBeTruthy();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
