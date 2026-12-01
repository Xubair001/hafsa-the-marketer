import { randomUUID } from "node:crypto";

export const PASSWORD = "Str0ng-Passw0rd!";

/** A unique throwaway email so tests never collide with each other or with old runs. */
export function uniqueEmail(): string {
  return `e2e+${randomUUID().slice(0, 8)}@example.com`;
}
