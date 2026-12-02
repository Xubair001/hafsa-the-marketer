import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export const metadata = contentMetadata("contact-us");

export default function Page() {
  return <ContentPageView slug="contact-us" />;
}
