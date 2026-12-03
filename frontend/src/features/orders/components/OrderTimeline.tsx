import type { OrderDetail } from "../types";

const PROGRESS = [
  { status: "pending", label: "Order placed" },
  { status: "confirmed", label: "Confirmed" },
  { status: "packed", label: "Packed" },
  { status: "shipped", label: "Shipped" },
  { status: "delivered", label: "Delivered" },
];

const formatWhen = (iso: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

type OrderTimelineProps = { order: Pick<OrderDetail, "timeline" | "status" | "courier_name" | "tracking_number"> };

/** Where the order is now: each step it reached with its time, the steps still ahead, and courier details. */
export function OrderTimeline({ order }: OrderTimelineProps) {
  const reached = new Map(order.timeline.map((event) => [event.status, event]));
  const ended = order.status === "cancelled" || order.status === "returned";
  const steps = ended
    ? [...PROGRESS.filter((step) => reached.has(step.status)), ...order.timeline.filter((event) => event.status === order.status).map((event) => ({ status: event.status, label: event.label }))]
    : PROGRESS;

  return (
    <section aria-labelledby="progress-heading" className="mt-10">
      <h2 id="progress-heading" className="mb-5 text-2xl">Order progress</h2>
      <ol className="space-y-0">
        {steps.map((step, index) => {
          const event = reached.get(step.status);
          const isCurrent = step.status === order.status;
          const isBad = ended && isCurrent;
          return (
            <li key={step.status} className="flex gap-4" aria-current={isCurrent ? "step" : undefined}>
              <div className="flex flex-col items-center">
                <span
                  aria-hidden="true"
                  className={`mt-1 size-3 rounded-full border ${
                    isBad ? "border-danger bg-danger" : event ? "border-ink bg-ink" : "border-line bg-canvas"
                  }`}
                />
                {index < steps.length - 1 && <span aria-hidden="true" className={`w-px flex-1 ${event ? "bg-ink" : "bg-line"}`} />}
              </div>
              <div className="pb-6 text-sm">
                <p className={event ? "font-medium" : "text-muted"}>
                  {step.label}
                  {!event && <span className="sr-only"> (not yet)</span>}
                </p>
                {event && <p className="text-xs text-muted">{formatWhen(event.at)}</p>}
              </div>
            </li>
          );
        })}
      </ol>
      {order.courier_name && (
        <p className="mt-2 border border-line bg-surface px-4 py-3 text-sm">
          Sent with <strong>{order.courier_name}</strong>
          {order.tracking_number && <>, tracking number <strong>{order.tracking_number}</strong></>}.
        </p>
      )}
    </section>
  );
}
