import type { Metadata } from "next";

import { Container } from "@/components/ui/Container";
import { AuthForm } from "@/features/auth/components/AuthForm";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <Container className="max-w-md py-16">
      <h1 className="mb-2 text-center text-4xl">Create your account</h1>
      <p className="mb-10 text-center text-sm text-muted">Save your details for faster checkout and track every order.</p>
      <AuthForm mode="register" />
    </Container>
  );
}
