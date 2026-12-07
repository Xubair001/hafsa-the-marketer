"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { TextAreaField } from "@/components/ui/TextAreaField";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { getReviewFormState, postReview } from "../api/review-requests";
import type { ReviewFormState } from "../types";

/** Works out what this visitor may do (sign in, buy first, write, or already wrote) and shows just that. */
export function ReviewForm({ slug }: { slug: string }) {
  const [state, setState] = useState<ReviewFormState | "loading">("loading");
  const [rating, setRating] = useState(0);
  const [formError, setFormError] = useState<string>();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [thanks, setThanks] = useState(false);

  useEffect(() => {
    let active = true;
    getReviewFormState(slug).then(
      (next) => active && setState(next),
      () => active && setState("not_purchased"),
    );
    return () => {
      active = false;
    };
  }, [slug]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setFormError(undefined);
    setFieldErrors({});
    if (rating === 0) {
      setFormError("Please choose a star rating.");
      return;
    }
    setIsSubmitting(true);
    try {
      await postReview(slug, {
        rating,
        title: String(form.get("title") ?? "").trim(),
        body: String(form.get("body") ?? "").trim(),
        website: String(form.get("website") ?? ""),
      });
      setThanks(true);
      setState("reviewed");
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFieldErrors(error.fieldErrors);
        setFormError(Object.keys(error.fieldErrors).length > 0 ? undefined : error.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  }

  if (state === "loading") return null;
  if (thanks) {
    return <p role="status" className="border border-line bg-surface px-4 py-3 text-sm">Thank you! Your review is now on the page.</p>;
  }
  if (state === "reviewed") return <p className="text-sm text-muted">You have already reviewed this piece. Thank you.</p>;
  if (state === "signed_out") {
    return (
      <p className="text-sm text-muted">
        <Link href={`/login?next=${encodeURIComponent(`/products/${slug}`)}`} className="border-b border-accent text-ink">Sign in</Link>{" "}
        to review this piece if you have received it.
      </p>
    );
  }
  if (state === "not_purchased") {
    return <p className="text-sm text-muted">Reviews come from customers whose order has been delivered.</p>;
  }

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Write a review" className="max-w-xl space-y-5">
      <h3 className="text-xl">Write a review</h3>
      {formError && (
        <p role="alert" className="border border-danger/40 bg-danger/5 px-4 py-3 text-sm text-danger">{formError}</p>
      )}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Leave this empty
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      <fieldset>
        <legend className="mb-2 text-xs font-medium uppercase tracking-[0.18em]">Your rating</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <label key={n} className={`cursor-pointer text-3xl leading-none ${n <= rating ? "text-accent-strong" : "text-line"}`}>
              <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => setRating(n)} className="sr-only" />
              <span aria-hidden>★</span>
              <span className="sr-only">{n} {n === 1 ? "star" : "stars"}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <TextField label="Headline (optional)" name="title" maxLength={100} error={fieldErrors.title?.[0]} />
      <TextAreaField label="Your review" name="body" rows={4} maxLength={2000} required hint="At least 10 characters. Tell others about the fit, fabric and quality." error={fieldErrors.body?.[0]} />
      <Button type="submit" isLoading={isSubmitting}>{isSubmitting ? "Posting..." : "Post review"}</Button>
    </form>
  );
}
