import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export const metadata = contentMetadata("terms");

export default function Page() {
  return <ContentPageView slug="terms" />;
}
