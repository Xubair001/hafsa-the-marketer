import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export const metadata = contentMetadata("privacy");

export default function Page() {
  return <ContentPageView slug="privacy" />;
}
