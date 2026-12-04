"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ApiRequestError } from "@/lib/api-browser";

import { updateTeamMember } from "../api/admin-requests";
import type { AdminTeamMember } from "../types";

/** Change a team member's role or switch their access off and on. */
export function MemberActions({ member, isYou }: { member: AdminTeamMember; isYou: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function change(payload: { role?: string; is_active?: boolean }) {
    setBusy(true);
    setError(undefined);
    try {
      await updateTeamMember(member.id, payload);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (isYou) return <span className="text-xs text-muted">This is you</span>;
  return (
    <div className="flex flex-wrap items-center gap-3">
      <select
        aria-label={`Role for ${member.email}`}
        value={member.staff_role}
        disabled={busy}
        onChange={(event) => change({ role: event.target.value })}
        className="rounded-lg border border-line bg-canvas px-2 py-1.5 text-sm"
      >
        <option value="owner">Owner</option>
        <option value="manager">Manager</option>
        <option value="staff">Staff</option>
      </select>
      <button
        type="button"
        disabled={busy}
        onClick={() => change({ is_active: !member.is_active })}
        className="text-xs uppercase tracking-[0.15em] text-accent-strong hover:underline disabled:opacity-50"
      >
        {member.is_active ? "Switch off" : "Switch on"}
      </button>
      {error && <span role="alert" className="text-xs text-danger">{error}</span>}
    </div>
  );
}
