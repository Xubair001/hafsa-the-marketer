/**
 * The business rules quoted on the policy pages, the FAQ and the product page.
 * They live in one place so the wording can never disagree with itself.
 * NOTE: these are sensible starting values. The business owner must confirm every one.
 */
export const POLICY = {
  exchangeWindowHours: 24,
  dispatchUnstitched: "5 to 7 working days",
  dispatchPret: "7 to 10 working days",
  deliveryAfterDispatch: "3 to 5 working days",
  codCountry: "Pakistan",
  lastUpdated: "2 December 2026",
} as const;
