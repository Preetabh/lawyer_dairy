const trimSlash = (url: string) => url.replace(/\/$/, "");

// Default to empty string so local Sign In / Register route directly to /login and /register on this Astro app
const appUrl = trimSlash(import.meta.env.PUBLIC_APP_URL ?? "");
const whatsappNumber = "919194134646";
const whatsappMessage = "Namaste DigentTech, I have a query about CourtRegister.";

export const site = {
  name: "CourtRegister",
  url: trimSlash(import.meta.env.PUBLIC_SITE_URL ?? "https://courtregister.digenttech.in"),
  links: {
    register: `${appUrl}/register`,
    signIn: `${appUrl}/login`,
    whatsapp: `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappMessage)}`,
    phone: `tel:+${whatsappNumber}`,
    instagram: "https://instagram.com/digenttech",
  },
  phoneLabel: "+91-9194134646",
} as const;

export type Plan = { months: 1 | 2 | 6 | 12; price: number; featured?: boolean };

export const plans: readonly Plan[] = [
  { months: 1, price: 79 },
  { months: 2, price: 149 },
  { months: 6, price: 399 },
  { months: 12, price: 699, featured: true },
];

/** Per-month cost and saving against paying monthly, derived so they never drift from the prices. */
export function planMath({ months, price }: Plan) {
  const monthly = plans[0].price;
  return {
    perMonth: Math.round(price / months),
    isExact: price % months === 0,
    saving: monthly * months - price,
  };
}
