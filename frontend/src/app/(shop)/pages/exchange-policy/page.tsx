import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export function generateMetadata() {
  return contentMetadata("exchange-policy");
}

export default function Page() {
  return <ContentPageView slug="exchange-policy" />;
}
