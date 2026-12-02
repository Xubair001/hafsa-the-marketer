"use client";

type SortSelectProps = { formId: string; value: string; options: { value: string; label: string }[] };

/** Re-sorts as soon as a choice is made. Without JavaScript the filter form's button still works. */
export function SortSelect({ formId, value, options }: SortSelectProps) {
  return (
    <div className="flex items-center gap-3">
      <label htmlFor="sort-select" className="text-xs uppercase tracking-[0.18em] text-muted">
        Sort by
      </label>
      <select
        id="sort-select"
        name="ordering"
        form={formId}
        defaultValue={value}
        onChange={(event) => event.currentTarget.form?.requestSubmit()}
        className="border border-line bg-canvas px-3 py-2 text-sm outline-none focus:border-ink"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
