import { portalRequest } from "../../../lib/request";
import { currentUser } from "../../../lib/auth";
import { membership } from "../../../lib/membership";
import { confirm } from "../../../lib/billing";
import { offer } from "../../../lib/plans";
import Stripe from "stripe";

export async function POST(request: Request) {
  if (!portalRequest(request)) return new Response(null, { status: 415 });
  const owner = (await currentUser())?.id;
  if (!owner) return Response.json({ error: "Sign in to continue." }, { status: 401 });
  const body = await request.json();
  const key = process.env.STRIPE_SECRET_KEY,
    site = process.env.SITE_URL;
  const fail = (error: string) => Response.json({ error });
  if (!key || !site || !process.env.STRIPE_WEBHOOK_SECRET)
    return fail("Checkout isn’t enabled here. Applying is always free.");
  const stripe = new Stripe(key);
  try {
    const active = membership(owner);
    if (body.action === "billing" && active?.subscription && active.customer) {
      const portal = await stripe.billingPortal.sessions.create({
        customer: active.customer,
        return_url: site + "/studio",
      });
      return Response.json({ url: portal.url });
    }
    if (body.action === "checkout") {
      const plan = offer(body.plan, body.currency, body.cycle);
      if (!plan) return fail("Choose a valid plan.");
      if (active && (active.tier !== "basic" || plan.tier === "basic"))
        return fail("You have an active plan. See your resume studio for billing details.");
      const checkout = await stripe.checkout.sessions.create({
        mode: plan.recurring ? "subscription" : "payment",
        client_reference_id: owner,
        metadata: {
          product: "fintech-jobs",
          tier: plan.tier,
          currency: plan.currency,
          cycle: body.cycle,
        },
        line_items: [
          {
            price_data: {
              currency: plan.currency,
              unit_amount: plan.amount,
              product_data: { name: "Fintech Jobs · " + plan.name + " · " + plan.note },
              ...(plan.recurring ? { recurring: { interval: "month" as const } } : {}),
            },
            quantity: 1,
          },
        ],
        success_url: site + "/?purchase={CHECKOUT_SESSION_ID}#pricing",
        cancel_url: site + "/#pricing",
      });
      return Response.json({ url: checkout.url });
    }
    if (
      body.action === "confirm" &&
      typeof body.id === "string" &&
      /^cs_[a-zA-Z0-9_]+$/.test(body.id) &&
      (await confirm(stripe, await stripe.checkout.sessions.retrieve(body.id), owner))
    )
      return Response.json({ ok: true });
    return fail("Couldn’t verify access. Check your account.");
  } catch {
    return fail("Unable to connect to billing. Please try again later.");
  }
}
