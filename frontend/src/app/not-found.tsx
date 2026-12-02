import { ShopShell } from "@/components/layout/ShopShell";
import { ButtonLink } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";

export default function NotFound() {
  return (
    <ShopShell>
      <Container className="flex min-h-[50vh] flex-col items-center justify-center py-24 text-center">
        <p className="mb-3 text-xs uppercase tracking-[0.3em] text-accent-strong">Error 404</p>
        <h1 className="text-4xl sm:text-5xl">Page not found</h1>
        <p className="mt-4 max-w-md text-muted">
          The page you are looking for may have moved or is no longer available.
        </p>
        <ButtonLink href="/" className="mt-8">
          Back to the shop
        </ButtonLink>
      </Container>
    </ShopShell>
  );
}
