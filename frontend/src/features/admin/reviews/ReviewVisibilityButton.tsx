"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { ApiRequestError, apiPatch } from "@/lib/api-browser";

/** Hides a review from the shop (for example abuse or a wrong product) or shows it again. */
export function ReviewVisibilityButton({ reviewId, isPublished }: { reviewId: number; isPublished: boolean }) {
  const router = useRouter();
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);

  async function handleClick() {
    setIsBusy(true);
    setError(undefined);
    try {
      await apiPatch(`/admin/reviews/${reviewId}/`, { is_published: !isPublished });
      router.refresh();
    } catch (caught) {
      setError(caught instanceof ApiRequestError ? caught.message : "Something went wrong.");
    } finally {
      setIsBusy(false);
    }
  }

  return (
    <div>
      <Button variant="outline" size="sm" isLoading={isBusy} onClick={handleClick}>
        {isPublished ? "Hide from shop" : "Show in shop"}
      </Button>
      {error && <p role="alert" className="mt-2 text-sm text-danger">{error}</p>}
    </div>
  );
}
