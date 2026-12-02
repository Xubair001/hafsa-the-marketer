import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export const metadata = contentMetadata("faqs");

export default function Page() {
  return <ContentPageView slug="faqs" />;
}
