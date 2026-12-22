import type { ConnectStatus } from '../../services/providerPaymentService';

/** What the provider is told when they come back from Stripe's setup pages,
 *  read from Stripe's own answer, since coming back alone proves nothing. */
export function stripeReturnMessage(status: ConnectStatus): { title: string; message: string } {
  if (status.payoutsEnabled) {
    const bank = status.bankAccount;
    const where = bank ? ` Payouts go to ${bank.bankName ?? 'your bank'} ending ${bank.last4}.` : '';
    return {
      title: "You're set up to get paid!",
      message: `Your bank is connected through Stripe.${where} Your booking payments and paydays show here from now on.`,
    };
  }
  if (status.detailsSubmitted && !status.requirementsDue) {
    return {
      title: 'Stripe has your details',
      message: 'They\'re checking them now, which is usually quick. This page will say "connected" once they\'re done.',
    };
  }
  // Names the button the page shows in this state: Continue with Stripe
  // before the details go in, Update required details once Stripe asks for more.
  const button = status.detailsSubmitted ? 'Update required details' : 'Continue with Stripe';
  return {
    title: "Setup isn't finished yet",
    message: `Stripe still needs a few details before you can be paid. Tap ${button} to pick up where you left off.`,
  };
}
