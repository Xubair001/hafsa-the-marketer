import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export function generateMetadata() {
  return contentMetadata("about");
}

export default function Page() {
  return <ContentPageView slug="about" />;
}
