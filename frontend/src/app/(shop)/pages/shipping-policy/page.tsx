import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export const metadata = contentMetadata("shipping-policy");

export default function Page() {
  return <ContentPageView slug="shipping-policy" />;
}
