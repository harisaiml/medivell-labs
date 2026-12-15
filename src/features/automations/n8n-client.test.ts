import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { loadN8nActivity } from "./n8n-client";

describe("n8n read-only API client", () => {
  beforeEach(() => vi.restoreAllMocks());

  it("requests bounded workflow and execution summaries without execution data", async () => {
    const fetchMock = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(Response.json({ data: [{ id: "wf-1", name: "Onboarding", active: true }] }))
      .mockResolvedValueOnce(Response.json({ data: [{ id: "ex-1", workflowId: "wf-1", status: "success" }] }));
    const result = await loadN8nActivity({ apiBaseUrl: "https://flows.example.com/api/v1/", apiKey: "private-key" }, fetchMock);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][0]).toBe("https://flows.example.com/api/v1/workflows?limit=100");
    expect(fetchMock.mock.calls[1][0]).toBe("https://flows.example.com/api/v1/executions?limit=50&includeData=false");
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get("X-N8N-API-KEY")).toBe("private-key");
    expect(fetchMock.mock.calls.every(([, init]) => init?.redirect === "manual" && init?.cache === "no-store")).toBe(true);
    expect(result.workflows).toHaveLength(1);
    expect(result.executions[0].status).toBe("Succeeded");
  });

  it("returns a safe error without forwarding n8n response text", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(new Response("private-key leaked by remote", { status: 403 }));
    await expect(loadN8nActivity({ apiBaseUrl: "https://flows.example.com/api/v1", apiKey: "private-key" }, fetchMock))
      .rejects.toMatchObject({ message: "Could not load n8n workflow activity." });
  });
});
