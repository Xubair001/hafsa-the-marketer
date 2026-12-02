import { SITE_NAME } from "@/lib/config";

import { POLICY } from "./store-policy";

export type Block =
  | { type: "heading"; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[] };

export type ContentPage = {
  slug: string;
  title: string;
  description: string;
  /** Pages with their own layout (the contact form, the FAQ) set this instead of listing blocks. */
  kind?: "contact" | "faq";
  blocks: Block[];
};

const p = (text: string): Block => ({ type: "paragraph", text });
const h = (text: string): Block => ({ type: "heading", text });
const list = (...items: string[]): Block => ({ type: "list", items });

/** Written for a clothing shop selling in Pakistan. The owner should review every page before launch. */
export const CONTENT_PAGES: ContentPage[] = [
  {
    slug: "about",
    title: "About us",
    description: `The story behind ${SITE_NAME}.`,
    blocks: [
      p(`${SITE_NAME} brings you unstitched, pret and luxury pret clothing for women, chosen for quality fabric and careful finishing.`),
      h("What we believe"),
      p("Clothing should feel as good as it looks. Every piece is checked for fabric, stitching and embroidery before it is packed, and photographed as honestly as we can, so what arrives matches what you saw."),
      h("How we work"),
      list(
        "New pieces arrive regularly, in small quantities.",
        "Prices are clear: what you see is what you pay, with free delivery across Pakistan.",
        "If something is not right, our team will help you sort it out.",
      ),
      p("Questions or feedback? We would love to hear from you on our contact page."),
    ],
  },
  {
    slug: "shipping-policy",
    title: "Shipping policy",
    description: "How and when your order is delivered.",
    blocks: [
      h("Delivery across Pakistan"),
      p("Delivery is free on every order inside Pakistan. There is no minimum order value."),
      h("How long it takes"),
      list(
        `Unstitched pieces are dispatched in ${POLICY.dispatchUnstitched}.`,
        `Ready-to-wear (pret) pieces are dispatched in ${POLICY.dispatchPret}.`,
        `After dispatch, delivery usually takes ${POLICY.deliveryAfterDispatch}.`,
      ),
      p("Orders are processed Monday to Saturday. Orders placed on a public holiday are processed on the next working day."),
      h("Tracking"),
      p("You will receive your tracking details by email once your order is shipped. You can also see your order status any time on your account page."),
      h("Paying for your order"),
      p(`Cash on delivery is available for deliveries inside ${POLICY.codCountry}. Please keep the exact amount ready for the courier.`),
      h("International orders"),
      p("International delivery is not available yet. We are working on it and will announce it here."),
    ],
  },
  {
    slug: "exchange-policy",
    title: "Exchange policy",
    description: "What to do if your order is damaged or the wrong size.",
    blocks: [
      h("When we can exchange"),
      p(`We accept exchanges within ${POLICY.exchangeWindowHours} hours of delivery if your item arrived damaged, has a manufacturing defect, or is the wrong size or item.`),
      h("Conditions"),
      list(
        "The item must be unworn, unwashed and in its original packaging with all tags attached.",
        "Sale items are not eligible for exchange unless they arrived damaged.",
        "Unstitched fabric that has been cut cannot be exchanged.",
      ),
      h("How to ask for an exchange"),
      list(
        "Contact us within the exchange window using our contact page, quoting your order number.",
        "Include a clear photo of the item and, if relevant, the problem.",
        "We will confirm whether the exchange is possible and tell you how to send the item back.",
      ),
      p("Exchanges are subject to stock availability. If the size or item you need is not available, we will offer a store credit voucher."),
      h("Cancelling an order"),
      p("An order can be cancelled before it is shipped by contacting us as soon as possible. Once an order is shipped it cannot be cancelled."),
    ],
  },
  {
    slug: "terms",
    title: "Terms & conditions",
    description: `The terms of using ${SITE_NAME}.`,
    blocks: [
      p(`These terms apply to your use of this website and to every order you place with ${SITE_NAME}. By placing an order you agree to them.`),
      h("Orders"),
      list(
        "An order is confirmed once our team has contacted you and confirmed it. Until then we may cancel it, for example if an item turns out to be unavailable.",
        "Prices are in Pakistani rupees and include all taxes unless we say otherwise.",
        "Please check your delivery address and phone number carefully. We cannot be responsible for delays caused by incorrect details.",
      ),
      h("Products and colours"),
      p("We photograph our products with care, but colours can look slightly different on different screens, and embroidery or laces may vary a little from the photo."),
      h("Accounts"),
      p("You are responsible for keeping your password private. Please tell us straight away if you think someone else has used your account."),
      h("Delivery, exchanges and payment"),
      p("Our shipping policy and exchange policy form part of these terms."),
      h("Changes"),
      p(`We may update these terms from time to time. The date at the bottom of this page shows when they last changed.`),
    ],
  },
  {
    slug: "privacy",
    title: "Privacy policy",
    description: "What information we collect and how we use it.",
    blocks: [
      p(`${SITE_NAME} respects your privacy. This page explains what we collect, why, and the choices you have.`),
      h("What we collect"),
      list(
        "Details you give us when you order: your name, email address, phone number and delivery address.",
        "Your account details if you create one: email address and a securely stored (hashed) password.",
        "Messages you send through the contact form.",
        "Your order history, and the items you save to your wishlist or put in your bag.",
      ),
      h("Why we use it"),
      list(
        "To process, deliver and confirm your orders, and to contact you about them.",
        "To answer your questions and handle exchanges.",
        "To keep the shop secure and prevent misuse.",
      ),
      h("Cookies"),
      p("We use only the cookies the shop needs to work: one that keeps you signed in and remembers your bag and wishlist, and one that protects forms against forgery. We do not use advertising cookies."),
      h("Sharing"),
      p("We share your name, phone number and address with the courier delivering your order, and with payment providers when online payment is available. We do not sell your information."),
      h("Your choices"),
      p("You can ask us to see, correct or delete the information we hold about you by contacting us. Orders we are required to keep for accounting purposes may be kept for as long as the law requires."),
    ],
  },
  {
    slug: "faqs",
    title: "Frequently asked questions",
    description: "Quick answers about ordering, delivery and exchanges.",
    kind: "faq",
    blocks: [],
  },
  {
    slug: "contact-us",
    title: "Contact us",
    description: "Questions about an order, a size or a piece? Send us a message.",
    kind: "contact",
    blocks: [],
  },
];

export const findContentPage = (slug: string) => CONTENT_PAGES.find((page) => page.slug === slug);
