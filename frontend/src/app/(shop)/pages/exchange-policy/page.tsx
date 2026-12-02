import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export const metadata = contentMetadata("exchange-policy");

export default function Page() {
  return <ContentPageView slug="exchange-policy" />;
}
