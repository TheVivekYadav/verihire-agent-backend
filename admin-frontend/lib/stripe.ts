import Stripe from 'stripe';

let stripeInstance: Stripe | undefined;

function getStripeInstance(): Stripe {
  if (!stripeInstance) {
    if (!process.env.STRIPE_SECRET_KEY) {
      throw new Error('STRIPE_SECRET_KEY environment variable is required');
    }
    stripeInstance = new Stripe(process.env.STRIPE_SECRET_KEY, { typescript: true });
  }
  return stripeInstance;
}

export const stripe = new Proxy<Stripe>({} as Stripe, {
  get(_, prop) {
    const instance = getStripeInstance();
    const value = Reflect.get(instance, prop as string);
    return typeof value === 'function' ? value.bind(instance) : value;
  },
});
