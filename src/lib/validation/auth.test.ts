import { describe, expect, it } from "vitest";
import { signInSchema } from "./auth";

describe("sign-in input", () => {
  it("trims valid email and accepts a nonempty password", () => {
    expect(signInSchema.parse({ email: " owner@example.com ", password: "secret" })).toEqual({
      email: "owner@example.com",
      password: "secret",
    });
  });

  it("rejects invalid email and empty password", () => {
    expect(signInSchema.safeParse({ email: "owner", password: "" }).success).toBe(false);
  });
});
