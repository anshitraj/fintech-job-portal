export const plans = {
  basic: { name: "Basic", inr: 199, usd: 2, reworks: 2 },
  starter: { name: "Starter", inr: 499, usd: 7, reworks: 15 },
  pro: { name: "Pro", inr: 1499, usd: 19, reworks: 40 },
};
export type Tier = keyof typeof plans;
export function offer(tier: unknown, currency: unknown, cycle: unknown) {
  if (tier !== "basic" && tier !== "starter" && tier !== "pro") return;
  if (currency !== "usd" && currency !== "inr") return;
  if (cycle !== "monthly" && cycle !== "pass") return;
  const plan = plans[tier];
  const pass = tier !== "basic" && cycle === "pass",
    recurring = tier !== "basic" && !pass;
  const price = plan[currency] * (pass ? 3 : 1);
  return {
    ...plan,
    tier,
    currency,
    pass,
    recurring,
    amount: price * 100,
    label: currency === "usd" ? "$" + price : "₹" + price.toLocaleString("en-IN"),
    note: pass
      ? "3 months · No renewal"
      : recurring
        ? "Per month · Cancel anytime"
        : "Pay once · Lifetime access",
    features: [
      plan.reworks + " resume reworks a day" + (tier === "basic" ? " (5 a week)" : ""),
      "Resume builder and PDF downloads",
      "Auto-apply on supported job forms",
      "Review every application before sending",
    ],
  };
}
