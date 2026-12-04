"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/TextField";
import { ApiRequestError } from "@/lib/api-browser";

import { revertPageContent, savePageContent } from "../api/admin-requests";

type PageEditorProps = {
  slug: string;
  title: string;
  description: string;
  body: string;
  customised: boolean;
};

export function PageEditor({ slug, title, description, body, customised }: PageEditorProps) {
  const router = useRouter();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});
  const [formError, setFormError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (name: string) => String(form.get(name) ?? "");
    setBusy(true);
    setFormError(undefined);
    setFieldErrors({});
    setSaved(false);
    try {
      await savePageContent(slug, { title: text("title").trim(), description: text("description").trim(), body: text("body").trim() });
      setSaved(true);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiRequestError) {
        setFieldErrors(error.fieldErrors);
        if (Object.keys(error.fieldErrors).length === 0) setFormError(error.message);
      } else {
        setFormError("Something went wrong. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function handleRevert() {
    if (!window.confirm("Go back to the original wording? Your changes to this page will be lost.")) return;
    setBusy(true);
    try {
      await revertPageContent(slug);
      router.refresh();
    } catch (error) {
      setFormError(error instanceof ApiRequestError ? error.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  const error = (name: string) => fieldErrors[name]?.[0];
  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Edit page" className="space-y-4">
      {formError && <p role="alert" className="text-sm text-danger">{formError}</p>}
      {saved && <p role="status" className="text-sm text-success">Saved. The page updates within a minute.</p>}
      <TextField label="Page title" name="title" required defaultValue={title} error={error("title")} />
      <TextField label="One-line description" name="description" defaultValue={description} error={error("description")} />
      <div className="space-y-1.5">
        <label htmlFor="page-body" className="block text-xs font-medium uppercase tracking-[0.18em]">Page text</label>
        <textarea
          id="page-body"
          name="body"
          required
          rows={22}
          defaultValue={body}
          className="w-full border border-line bg-canvas px-4 py-3 font-mono text-sm outline-none hover:border-muted focus:border-ink focus:ring-3 focus:ring-accent/20"
        />
        {error("body") && <p role="alert" className="text-sm text-danger">{error("body")}</p>}
        <p className="text-xs text-muted">Start a line with <code>## </code> for a heading, or <code>- </code> for a bullet. Leave a blank line between paragraphs.</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" isLoading={busy}>Save page</Button>
        {customised && <Button type="button" variant="outline" disabled={busy} onClick={handleRevert}>Go back to the original</Button>}
      </div>
    </form>
  );
}
