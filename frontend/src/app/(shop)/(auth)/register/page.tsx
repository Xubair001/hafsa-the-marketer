import type { Metadata } from "next";
import { Suspense } from "react";

import { Container } from "@/components/ui/Container";
import { Skeleton } from "@/components/ui/Skeleton";
import { AuthForm } from "@/features/auth/components/AuthForm";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <Container className="max-w-md py-16">
      <h1 className="mb-2 text-center text-4xl">Create your account</h1>
      <p className="mb-10 text-center text-sm text-muted">Save your details for faster checkout and track every order.</p>
      {/* One boundary, one form: the placeholder has no inputs, so nothing typed can be swapped away. */}
      <Suspense fallback={<Skeleton className="h-72" />}>
        <AuthForm mode="register" />
      </Suspense>
    </Container>
  );
}
