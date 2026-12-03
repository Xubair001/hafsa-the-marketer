import type { BulkResult } from "../api/admin-requests";

/** Tells the owner what a bulk action did, and which products it left alone and why. */
export function BulkResultNote({ result, verb }: { result: BulkResult; verb: string }) {
  return (
    <div role="status" className="rounded-lg border border-line bg-surface/60 px-4 py-3 text-sm">
      <p>
        {result.changed === 0 ? "Nothing changed" : `${verb}: ${result.changed} ${result.changed === 1 ? "product" : "products"}`}
        {result.unchanged > 0 && <span className="text-muted"> ({result.unchanged} already that way)</span>}.
      </p>
      {result.skipped.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-danger">
          {result.skipped.map((item) => (
            <li key={item.id}>{item.name}: {item.reason}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
