"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { ApiRequestError, apiPost } from "@/lib/api-browser";

export function ResolveButton({ messageId, isResolved }: { messageId: number; isResolved: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  async function handleClick() {
    setIsBusy(true);
    setError(undefined);
    try {
      await apiPost(`/admin/messages/${messageId}/resolve/`, { resolved: !isResolved });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Something went wrong.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div>
      <Button variant={isResolved ? "outline" : "primary"} size="sm" isLoading={isBusy} onClick={handleClick}>
        {isResolved ? "Reopen" : "Mark as handled"}
      </Button>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
