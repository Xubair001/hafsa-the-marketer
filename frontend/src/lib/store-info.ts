/**
 * Public contact details of the business. Set these in the environment (see .env.example).
 * Anything left empty is simply not shown, so the site never displays made-up details.
 */
const clean = (value: string | undefined) => value?.trim() || undefined;

export const STORE_INFO = {
  email: clean(process.env.NEXT_PUBLIC_SUPPORT_EMAIL),
  phone: clean(process.env.NEXT_PUBLIC_SUPPORT_PHONE),
  whatsapp: clean(process.env.NEXT_PUBLIC_SUPPORT_WHATSAPP),
  hours: clean(process.env.NEXT_PUBLIC_SUPPORT_HOURS),
  address: clean(process.env.NEXT_PUBLIC_STORE_ADDRESS),
};
