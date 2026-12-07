"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { Role } from "./AdminNav";

const RANK: Record<Role, number> = { staff: 1, manager: 2, owner: 3 };
const RoleContext = createContext<Role>("staff");

export const AdminRoleProvider = RoleContext.Provider;

/** Changing the catalogue, prices, delivery rules and site content is for managers and the owner. */
export function useCanWrite(): boolean {
  return RANK[useContext(RoleContext)] >= RANK.manager;
}

/** Shows its children only to people who may change things (for example an "Add" button). */
export function ManagerOnly({ children }: { children: ReactNode }) {
  return useCanWrite() ? <>{children}</> : null;
}

/**
 * Shows a form to everyone but switches every field and button off for people who may only look.
 * The server refuses their changes anyway; this just stops the buttons promising something untrue.
 */
export function ViewOnlyForStaff({ children }: { children: ReactNode }) {
  if (useCanWrite()) return <>{children}</>;
  return (
    <div>
      <p role="note" className="mb-3 text-xs text-muted">View only. Ask a manager or the owner to change this.</p>
      <fieldset disabled className="min-w-0 opacity-70">{children}</fieldset>
    </div>
  );
}
