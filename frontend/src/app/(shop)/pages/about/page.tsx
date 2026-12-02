import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export const metadata = contentMetadata("about");

export default function Page() {
  return <ContentPageView slug="about" />;
}
