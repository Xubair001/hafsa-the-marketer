import type { Metadata } from "next";

import { Container } from "@/components/ui/Container";
import { AuthForm } from "@/features/auth/components/AuthForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <Container className="max-w-md py-16">
      <h1 className="mb-2 text-center text-4xl">Welcome back</h1>
      <p className="mb-10 text-center text-sm text-muted">Sign in to see your orders and saved details.</p>
      <AuthForm mode="login" />
    </Container>
  );
}
