import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { PageHeader } from "@/components/admin/PageHeader";
import { Pagination } from "@/components/admin/Pagination";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Skeleton } from "@/components/ui/Skeleton";
import { getAdminMessages } from "@/features/admin/api/admin-server";
import { formatDateTime } from "@/features/admin/lib/format";
import { ResolveButton } from "@/features/admin/messages/ResolveButton";

export const metadata: Metadata = { title: "Messages" };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);
const TABS = [
  { value: "", label: "All" },
  { value: "open", label: "Waiting" },
  { value: "resolved", label: "Handled" },
];

export default function MessagesPage({ searchParams }: PageProps<"/admin/messages">) {
  return (
    <>
      <PageHeader title="Messages" description="Questions and requests sent through the contact form." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <MessagesList searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function MessagesList({ searchParams }: Pick<PageProps<"/admin/messages">, "searchParams">) {
  const raw = await searchParams;
  const state = first(raw.state) ?? "";
  const search = first(raw.q) ?? "";
  const page = Math.max(Number(first(raw.page)) || 1, 1);
  const messages = await getAdminMessages({ state, q: search, page });

  const tabClasses = (active: boolean) =>
    `whitespace-nowrap px-4 py-2 text-sm border ${active ? "border-ink bg-ink text-canvas" : "border-line hover:border-ink"}`;

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <nav aria-label="Filter messages" className="flex gap-2">
          {TABS.map((tab) => (
            <Link key={tab.value} href={tab.value ? `/admin/messages?state=${tab.value}` : "/admin/messages"} className={tabClasses(state === tab.value)}>
              {tab.label}
            </Link>
          ))}
        </nav>
        <form action="/admin/messages" role="search" className="flex gap-2">
          {state && <input type="hidden" name="state" value={state} />}
          <label className="sr-only" htmlFor="message-search">Search messages</label>
          <input id="message-search" name="q" defaultValue={search} placeholder="Name, email or text" className="w-56 border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-ink" />
          <button type="submit" className="border border-ink px-4 py-2 text-xs uppercase tracking-[0.15em] hover:bg-ink hover:text-canvas">Search</button>
        </form>
      </div>

      {messages.results.length === 0 ? (
        <p className="border border-line p-10 text-center text-muted">No messages here.</p>
      ) : (
        <ul className="space-y-4">
          {messages.results.map((message) => (
            <li key={message.id} className="border border-line p-5" aria-label={`Message from ${message.name}`}>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-medium">{message.name}</p>
                  <p className="text-sm text-muted">
                    <a href={`mailto:${message.email}`} className="hover:text-accent-strong">{message.email}</a>
                    {message.phone_number && <> &middot; <a href={`tel:${message.phone_number}`} className="hover:text-accent-strong">{message.phone_number}</a></>}
                  </p>
                </div>
                <div className="text-right text-sm text-muted">
                  <StatusBadge value={message.is_resolved ? "delivered" : "pending"} label={message.is_resolved ? "Handled" : "Waiting"} />
                  <p className="mt-1">{formatDateTime(message.created_at)}</p>
                </div>
              </div>
              <p className="mb-4 whitespace-pre-line text-sm leading-relaxed">{message.message}</p>
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <a href={`mailto:${message.email}?subject=Re: your message to Hafsa`} className="text-xs uppercase tracking-[0.15em] text-accent-strong">Reply by email</a>
                <ResolveButton messageId={message.id} isResolved={message.is_resolved} />
              </div>
              {message.is_resolved && message.resolved_by_email && (
                <p className="mt-2 text-xs text-muted">Handled by {message.resolved_by_email}{message.resolved_at && ` on ${formatDateTime(message.resolved_at)}`}</p>
              )}
            </li>
          ))}
        </ul>
      )}
      <Pagination basePath="/admin/messages" query={{ state, q: search }} page={page} hasNext={messages.next !== null} />
    </>
  );
}
