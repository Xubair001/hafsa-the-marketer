import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export function generateMetadata() {
  return contentMetadata("privacy");
}

export default function Page() {
  return <ContentPageView slug="privacy" />;
}
