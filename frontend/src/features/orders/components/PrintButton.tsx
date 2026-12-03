"use client";

import { Button } from "@/components/ui/Button";

/** Opens the browser's print dialog, where the invoice can be printed or saved as a PDF. */
export function PrintButton() {
  return (
    <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
      Print or save as PDF
    </Button>
  );
}
