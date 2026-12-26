import Stripe from "stripe";
import { confirm, refreshSubscription } from "../../../../lib/billing";
import { database } from "../../../../lib/database.mjs";
export async function POST(request: Request) {
  const key = process.env.STRIPE_SECRET_KEY,
    secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!key || !secret) return new Response(null, { status: 503 });
  const stripe = new Stripe(key);
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      await request.text(),
      request.headers.get("stripe-signature") || "",
      secret,
    );
  } catch {
    return new Response(null, { status: 400 });
  }
  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded":
      await confirm(stripe, event.data.object, event.data.object.client_reference_id || "");
      break;
    case "invoice.paid": {
      const sub = event.data.object.parent?.subscription_details?.subscription;
      if (typeof sub === "string") await refreshSubscription(stripe, sub);
      break;
    }
    case "customer.subscription.deleted":
      database()
        .prepare("UPDATE memberships SET until=0 WHERE subscription=?")
        .run(event.data.object.id);
      break;
    case "charge.refunded": {
      const charge = event.data.object;
      if (charge.refunded && typeof charge.payment_intent === "string") {
        const sessions = await stripe.checkout.sessions.list({ payment_intent: charge.payment_intent });
        for (const session of sessions.data)
          database().prepare("UPDATE memberships SET until=0 WHERE id=?").run(session.id);
      }
      break;
    }
  }
  return Response.json({ ok: true });
}
