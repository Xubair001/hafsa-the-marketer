import type { Metadata } from "next";
import { Suspense } from "react";

import { Container } from "@/components/ui/Container";
import { Skeleton } from "@/components/ui/Skeleton";
import { AuthForm } from "@/features/auth/components/AuthForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <Container className="max-w-md py-16">
      <h1 className="mb-2 text-center text-4xl">Welcome back</h1>
      <p className="mb-10 text-center text-sm text-muted">Sign in to see your orders and saved details.</p>
      {/* One boundary, one form: the placeholder has no inputs, so nothing typed can be swapped away. */}
      <Suspense fallback={<Skeleton className="h-72" />}>
        <AuthForm mode="login" />
      </Suspense>
    </Container>
  );
}
