import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export function generateMetadata() {
  return contentMetadata("shipping-policy");
}

export default function Page() {
  return <ContentPageView slug="shipping-policy" />;
}
