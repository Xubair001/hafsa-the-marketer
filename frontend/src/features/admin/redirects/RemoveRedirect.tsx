"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { ApiRequestError } from "@/lib/api-browser";

import { deleteRedirect } from "../api/admin-requests";

export function RemoveRedirect({ id, from }: { id: number; from: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  async function remove() {
    setBusy(true);
    try {
      await deleteRedirect(id);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="flex items-center gap-2">
      {error && <span role="alert" className="text-xs text-danger">{error}</span>}
      <button type="button" disabled={busy} onClick={remove} aria-label={`Remove redirect from ${from}`} className="text-xs uppercase tracking-[0.15em] text-danger hover:underline disabled:opacity-50">
        Remove
      </button>
    </span>
  );
}
