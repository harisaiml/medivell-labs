import { describe, expect, it } from "vitest";
import { workflowAssetMetadataSchema, workflowAssetIdSchema, workflowNoteIdSchema, workflowNoteSchema } from "./hub-domain";

describe("AI Workflows hub input validation", () => {
  it("validates and trims sticky notes", () => {
    const id = "63ef3d6d-733f-4c7e-b00c-511014def301";
    expect(workflowNoteSchema.parse({ title: "  Lead handoff  ", body: "  Send alert after score  ", color: "blue" }))
      .toMatchObject({ title: "Lead handoff", body: "Send alert after score", color: "blue" });
    expect(workflowNoteSchema.safeParse({ id, title: "", body: "", color: "lime" }).success).toBe(false);
    expect(workflowNoteSchema.safeParse({ title: "Valid", body: "x".repeat(5001), color: "lime" }).success).toBe(false);
    expect(workflowNoteIdSchema.safeParse({ id }).success).toBe(true);
    expect(workflowAssetIdSchema.safeParse({ id: "not-an-id" }).success).toBe(false);
  });

  it("limits library metadata to supported platforms and lengths", () => {
    expect(workflowAssetMetadataSchema.parse({ displayName: "  Onboarding  ", platform: "n8n", description: "  Client intake  " }))
      .toEqual({ displayName: "Onboarding", platform: "n8n", description: "Client intake" });
    expect(workflowAssetMetadataSchema.safeParse({ displayName: "Flow", platform: "custom-engine", description: "" }).success).toBe(false);
    expect(workflowAssetMetadataSchema.safeParse({ displayName: "x".repeat(141), platform: "other", description: "" }).success).toBe(false);
  });
});
