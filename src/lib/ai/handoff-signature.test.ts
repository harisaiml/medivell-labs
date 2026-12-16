import { describe, expect, it } from "vitest";
import { signHandoffEnvelope, verifyHandoffSignature } from "./handoff-signature";

describe("signed n8n handoff envelopes", () => {
  const secret = "s".repeat(32);
  const body = JSON.stringify({ version: 1, runId: "run-id", callbackToken: "token" });
  const signature = signHandoffEnvelope(secret, "1760000000", "nonce", body);

  it("verifies exact timestamp, nonce, and body bytes", () => {
    expect(verifyHandoffSignature(secret, "1760000000", "nonce", body, signature)).toBe(true);
    expect(verifyHandoffSignature(secret, "1760000001", "nonce", body, signature)).toBe(false);
    expect(verifyHandoffSignature(secret, "1760000000", "nonce", `${body} `, signature)).toBe(false);
  });

  it("rejects malformed signatures without comparing variable-length buffers", () => {
    expect(verifyHandoffSignature(secret, "1760000000", "nonce", body, "bad")).toBe(false);
  });
});
