import type { Metadata } from "next";

import { Container } from "@/components/ui/Container";
import { ForgotPasswordForm } from "@/features/auth/components/ForgotPasswordForm";

export const metadata: Metadata = { title: "Forgot password", robots: { index: false } };

export default function ForgotPasswordPage() {
  return (
    <Container className="max-w-md py-16">
      <h1 className="mb-2 text-center text-4xl">Forgot your password?</h1>
      <p className="mb-10 text-center text-sm text-muted">
        Enter your email and we will send you a link to choose a new one.
      </p>
      <ForgotPasswordForm />
    </Container>
  );
}
