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

/** Pre-filled WhatsApp URL carrying the exact selected plan details. */
export function buildPlanWhatsAppUrl({
  name,
  price,
  months,
  perMonth,
  isExact,
  saving,
  bestValue,
  locale,
}: {
  name: string;
  price: number;
  months: Plan["months"];
  perMonth: number;
  isExact: boolean;
  saving: number;
  bestValue?: boolean;
  locale: "en" | "hi";
}): string {
  const message =
    locale === "hi"
      ? [
          `नमस्ते DigentTech, मुझे CourtRegister का "${name}" प्लान लेना है।`,
          ``,
          `प्लान विवरण:`,
          `• अवधि: ${name} (${months} माह)${bestValue ? " — सबसे किफ़ायती" : ""}`,
          `• कुल शुल्क: ₹${price}`,
          `• प्रति माह: ${isExact ? `₹${perMonth}` : `लगभग ₹${perMonth}`}/माह`,
          ...(saving > 0 ? [`• बचत: ₹${saving}`] : []),
          ``,
          `कृपया आगे की प्रक्रिया बताएँ।`,
        ].join("\n")
      : [
          `Namaste DigentTech, I would like to subscribe to the CourtRegister "${name}" plan.`,
          ``,
          `Plan Details:`,
          `• Duration: ${name} (${months} ${months === 1 ? "month" : "months"})${bestValue ? " — Best Value" : ""}`,
          `• Total Price: ₹${price}`,
          `• Effective Rate: ${isExact ? `₹${perMonth}` : `~₹${perMonth}`}/month`,
          ...(saving > 0 ? [`• Saving: ₹${saving}`] : []),
          ``,
          `Please share the activation and payment details.`,
        ].join("\n");

  return `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;
}
