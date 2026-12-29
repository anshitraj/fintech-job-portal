import { Pricing } from "../../components/Pricing";
import { pageMeta } from "../../lib/seo";
export const dynamic = "force-dynamic";
export function generateMetadata() {
  return pageMeta(
    "/pricing",
    "Pricing | Fintech Jobs",
    "Compare free, Pro and Lifetime plans, personal agent prompts and resume tools. Direct applications are always free.",
  );
}
export default function PricingPage() {
  const enabled = !!(
    process.env.STRIPE_SECRET_KEY &&
    process.env.SITE_URL &&
    process.env.STRIPE_WEBHOOK_SECRET
  );
  return (
    <main>
      <Pricing enabled={enabled} page />
    </main>
  );
}
