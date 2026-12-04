import { ContentPageView, contentMetadata } from "@/features/content/components/ContentPageView";

export function generateMetadata() {
  return contentMetadata("contact-us");
}

export default function Page() {
  return <ContentPageView slug="contact-us" />;
}
