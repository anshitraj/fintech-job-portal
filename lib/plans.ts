// Keep the original identifiers and amounts for old purchases, receipts and webhook retries.
export const saleTiers = ["monthlyPro", "lifetime"] as const;
export const plans = {
  monthlyPro: { name: "Pro", inr: 199, usd: 3.99, reworks: 15 },
  lifetime: { name: "Lifetime", inr: 499, usd: 19, reworks: 40 },
  basic: { name: "Basic", inr: 199, usd: 2, reworks: 2 },
  starter: { name: "Starter", inr: 499, usd: 7, reworks: 15 },
  pro: { name: "Pro", inr: 1499, usd: 19, reworks: 40 },
};
export type Tier = keyof typeof plans;
export function promptLimit(tier?: Tier) {
  return tier === undefined ? 5 : tier === "lifetime" || tier === "pro" ? 100 : 30;
}

export function currentOffer(tier: unknown, currency: unknown, cycle: unknown) {
  if (tier !== "monthlyPro" && tier !== "lifetime") return;
  return offer(tier, currency, cycle);
}

export function offer(tier: unknown, currency: unknown, cycle: unknown) {
  if (
    tier !== "basic" &&
    tier !== "starter" &&
    tier !== "pro" &&
    tier !== "monthlyPro" &&
    tier !== "lifetime"
  )
    return;
  if ((tier === "monthlyPro" && cycle !== "monthly") || (tier === "lifetime" && cycle !== "once"))
    return;
  if (currency !== "usd" && currency !== "inr") return;
  if (tier !== "lifetime" && cycle !== "monthly" && cycle !== "pass") return;
  const plan = plans[tier];
  const pass = tier !== "basic" && cycle === "pass",
    recurring = tier !== "basic" && tier !== "lifetime" && !pass;
  const price = plan[currency] * (pass ? 3 : 1);
  return {
    ...plan,
    tier,
    currency,
    pass,
    recurring,
    amount: Math.round(price * 100),
    label: currency === "usd" ? "$" + price : "₹" + price.toLocaleString("en-IN"),
    note: pass
      ? "3 months · No renewal"
      : recurring
        ? "Per month · Cancel anytime"
        : "Pay once · Lifetime access",
    features: [
      promptLimit(tier) + " job prompts per 30 days",
      "Free revisions for the same job",
      plan.reworks + " resume reworks a day" + (tier === "basic" ? " (5 a week)" : ""),
      "Resume builder and PDF downloads",
      "Auto-apply on supported job forms",
      "Review every application before sending",
    ],
  };
}
