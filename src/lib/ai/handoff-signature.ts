import { createHmac, timingSafeEqual } from "node:crypto";

export function signHandoffEnvelope(secret: string, timestamp: string, nonce: string, body: string) {
  return createHmac("sha256", secret).update(`${timestamp}.${nonce}.${body}`, "utf8").digest("hex");
}

export function verifyHandoffSignature(secret: string, timestamp: string, nonce: string, body: string, signature: string) {
  if (!/^[a-f0-9]{64}$/.test(signature)) return false;
  const expected = Buffer.from(signHandoffEnvelope(secret, timestamp, nonce, body), "hex");
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
