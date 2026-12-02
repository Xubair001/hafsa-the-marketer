import { POLICY } from "./store-policy";

export type FaqGroup = { title: string; items: { question: string; answer: string }[] };

export const FAQ_GROUPS: FaqGroup[] = [
  {
    title: "Ordering",
    items: [
      {
        question: "Do I need an account to order?",
        answer: "No. You can check out as a guest. An account lets you see your order history, save addresses and keep a wishlist.",
      },
      {
        question: "How do I know my order went through?",
        answer: "You will see a confirmation page with your order number straight away, and we send the same details by email. Our team will then contact you to confirm the order.",
      },
      {
        question: "Can I change or cancel my order?",
        answer: "Yes, before it is shipped. Please contact us as soon as possible with your order number. Once an order has shipped it cannot be cancelled.",
      },
    ],
  },
  {
    title: "Payment",
    items: [
      {
        question: "How can I pay?",
        answer: `Cash on delivery is available for deliveries inside ${POLICY.codCountry}. Card payments are coming soon.`,
      },
      {
        question: "Is delivery free?",
        answer: "Yes. Delivery is free on every order inside Pakistan, with no minimum order value.",
      },
    ],
  },
  {
    title: "Delivery",
    items: [
      {
        question: "How long will my order take?",
        answer: `Unstitched pieces are dispatched in ${POLICY.dispatchUnstitched} and pret pieces in ${POLICY.dispatchPret}. Delivery then usually takes ${POLICY.deliveryAfterDispatch}.`,
      },
      {
        question: "Do you deliver internationally?",
        answer: "Not yet, but we are working on it.",
      },
      {
        question: "How can I track my order?",
        answer: "We email you the tracking details when your order ships, and you can see the status of every order on your account page.",
      },
    ],
  },
  {
    title: "Sizes, exchanges and care",
    items: [
      {
        question: "What if the size does not fit or the item is damaged?",
        answer: `Contact us within ${POLICY.exchangeWindowHours} hours of delivery and we will arrange an exchange. See our exchange policy for the conditions.`,
      },
      {
        question: "What does 'unstitched' mean?",
        answer: "Unstitched pieces come as fabric sets that you take to your own tailor to be made to your measurements. Pret pieces are ready to wear.",
      },
      {
        question: "How should I care for my clothes?",
        answer: "Each product page has a care guide. Most embroidered pieces should be dry cleaned only.",
      },
    ],
  },
];
