export const REGISTRATION_ACCESS_KEY = "registration_locked";

export function isRegistrationLocked(value: string | null | undefined): boolean {
  return value === "true";
}
