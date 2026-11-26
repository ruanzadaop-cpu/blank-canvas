import { describe, expect, it } from "vitest";
import { isRegistrationLocked } from "./registration-access";

describe("registration access", () => {
  it("starts unlocked when no setting has been stored", () => {
    expect(isRegistrationLocked(undefined)).toBe(false);
    expect(isRegistrationLocked(null)).toBe(false);
  });

  it("locks registration only for the stored true value", () => {
    expect(isRegistrationLocked("true")).toBe(true);
  });

  it("keeps registration unlocked for the stored false value", () => {
    expect(isRegistrationLocked("false")).toBe(false);
  });
});
