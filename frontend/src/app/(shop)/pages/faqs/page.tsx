import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export function generateMetadata() {
  return contentMetadata("faqs");
}

export default function Page() {
  return <ContentPageView slug="faqs" />;
}
