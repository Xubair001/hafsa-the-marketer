import type { Metadata } from "next";
import { Suspense } from "react";

import { Container } from "@/components/ui/Container";
import { Skeleton } from "@/components/ui/Skeleton";
import { ResetPasswordForm } from "@/features/auth/components/ResetPasswordForm";

export const metadata: Metadata = { title: "Choose a new password", robots: { index: false } };

export default function ResetPasswordPage() {
  return (
    <Container className="max-w-md py-16">
      <h1 className="mb-2 text-center text-4xl">Choose a new password</h1>
      <p className="mb-10 text-center text-sm text-muted">Pick something you have not used elsewhere.</p>
      <Suspense fallback={<Skeleton className="h-48" />}>
        <ResetPasswordForm />
      </Suspense>
    </Container>
  );
}
