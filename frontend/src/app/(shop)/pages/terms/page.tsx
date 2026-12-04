import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export function generateMetadata() {
  return contentMetadata("terms");
}

export default function Page() {
  return <ContentPageView slug="terms" />;
}
