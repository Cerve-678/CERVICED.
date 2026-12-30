// Headlines are signed image links; give the templates a secret to sign with.
process.env.EMAIL_TYPE_SECRET = 'test-secret';

// Pins the two rules the email redesign fixed, so they can't quietly come back.
//
// 1. A subject line is PLAIN TEXT. It used to be built from values the caller
//    had already escaped for HTML, so a service called "Gel manicure & art"
//    arrived in the inbox as "Gel manicure &amp; art".
// 2. A body is HTML. Escaping moved into the templates when it came out of the
//    callers, and a slot that was missed would put caller-controlled markup
//    into mail we send under our own domain.
//
// Both directions matter, and they pull against each other — which is exactly
// why the pair is worth a test rather than a comment.
//
// This file lives beside the templates rather than in src/tests/ because these
// are Deno modules importing with explicit .ts extensions; tsconfig.json
// excludes supabase/functions for that reason, and jest picks the file up here
// on its default testMatch regardless.
import {
  addressSharedEmail,
  appointmentReminderEmail,
  BOOKING_EMAIL_APP_BENEFITS,
  bookingConfirmationEmail,
  bookingRescheduledEmail,
  formToFillInEmail,
  clientHatAddedEmail,
  clientWelcomeEmail,
  refundEmail,
  feePaymentRequestEmail,
  generalWelcomeEmail,
  LINK_ONLY_GO_LIVE_STEPS,
  linkOnlyClientHatAddedEmail,
  linkOnlyGoLiveReminderEmail,
  linkOnlyHatAddedEmail,
  linkOnlyLiveEmail,
  linkOnlyWelcomeEmail,
  passwordChangedEmail,
  requestNotAcceptedEmail,
  providerHatAddedEmail,
  providerWelcomeEmail,
  recoveryCodeEmail,
  refundRequestedProviderEmail,
  payoutFailedSupportEmail,
  bankDisputeSupportEmail,
  moneySummaryEmail,
  signInCodeEmail,
  signupCodeEmail,
  mapsUrl,
  supportRequestEmail,
  waitlistSignupEmail,
  theWeeklyEmail,
} from './emailTemplates.ts';
import { formatUkMoment } from './bookingDates.ts';
import { EMAILED_REMINDER_TIMING, dayBeforeReminderComing, londonToday, reminderIsDue } from './reminderEmailTiming.ts';

/** No whitespace: firstNameOf() splits on it, so this survives whole. */
const HOSTILE = `<script>alert(1)</script>&"'`;
const AMPERSAND = 'Curls&Co';

const BOOKING = {
  providerName: 'Amara Lash Studio',
  service: 'Classic lash full set',
  date: 'Wednesday, 14 October 2026',
  time: '2:30pm',
  location: '12 Rose Street',
  reference: 'CRV-7K2QMX',
  basePrice: 65,
  addOns: [{ name: 'Lash bath', price: 8 }],
  serviceCharge: 1.99,
  depositAmount: 0,
  amountPaid: 74.99,
  paymentType: 'full',
  paymentStatus: 'fully_paid',
};

const every = () => [
  ['clientWelcomeEmail', clientWelcomeEmail({ name: HOSTILE })],
  ['providerWelcomeEmail', providerWelcomeEmail({ name: HOSTILE, businessName: HOSTILE })],
  ['clientHatAddedEmail', clientHatAddedEmail({ name: HOSTILE })],
  ['providerHatAddedEmail', providerHatAddedEmail({ name: HOSTILE, businessName: HOSTILE })],
  ['passwordChangedEmail', passwordChangedEmail({ name: HOSTILE })],
  [
    'theWeeklyEmail',
    theWeeklyEmail({
      dateLabel: HOSTILE,
      hero: { imageUrl: HOSTILE, caption: HOSTILE, providerName: HOSTILE, slug: HOSTILE },
      looks: [{ imageUrl: HOSTILE, caption: HOSTILE, providerName: HOSTILE, slug: HOSTILE }],
      due: { title: HOSTILE, providerName: HOSTILE, dueOn: HOSTILE },
      free: [{ providerName: HOSTILE, slug: HOSTILE, times: [HOSTILE] }],
      newArtists: [{ name: HOSTILE, slug: HOSTILE, logoUrl: HOSTILE, area: HOSTILE }],
    }),
  ],
  [
    'addressSharedEmail',
    addressSharedEmail({ providerName: HOSTILE, service: HOSTILE, date: HOSTILE, time: HOSTILE, address: HOSTILE, directions: HOSTILE }),
  ],
  [
    'appointmentReminderEmail',
    appointmentReminderEmail({
      providerName: HOSTILE, service: HOSTILE, date: HOSTILE, time: HOSTILE, daysAhead: 1,
      where: { kind: 'venue', address: HOSTILE }, dueAtAppointment: 10, instructions: HOSTILE,
    }),
  ],
  [
    'formToFillInEmail',
    formToFillInEmail({
      providerName: HOSTILE, service: HOSTILE, date: HOSTILE, time: HOSTILE, dueBy: HOSTILE, formUrl: `https://x.test/?k=${HOSTILE}`,
    }),
  ],
  [
    'bookingRescheduledEmail',
    bookingRescheduledEmail({
      providerName: HOSTILE, service: HOSTILE, date: HOSTILE, time: HOSTILE, was: { date: HOSTILE, time: HOSTILE },
      reference: HOSTILE, where: { kind: 'venue', address: HOSTILE }, dueAtAppointment: 10, manageUrl: `https://x.test/?k=${HOSTILE}`,
    }),
  ],
  [
    'requestNotAcceptedEmail',
    requestNotAcceptedEmail({
      providerName: HOSTILE, service: HOSTILE, date: HOSTILE, time: HOSTILE,
      money: { kind: 'released', amount: 45 },
    }),
  ],
  [
    'bookingConfirmationEmail',
    bookingConfirmationEmail({
      ...BOOKING,
      providerName: HOSTILE,
      service: HOSTILE,
      date: HOSTILE,
      time: HOSTILE,
      location: HOSTILE,
      reference: HOSTILE,
      addOns: [{ name: HOSTILE, price: 5 }],
    }),
  ],
  [
    'refundRequestedProviderEmail',
    refundRequestedProviderEmail({
      clientName: HOSTILE,
      service: HOSTILE,
      date: HOSTILE,
      time: HOSTILE,
      reason: HOSTILE,
    }),
  ],
  [
    'supportRequestEmail',
    supportRequestEmail({
      ticketRef: HOSTILE,
      category: HOSTILE,
      reporter: HOSTILE,
      description: HOSTILE,
      rows: [[HOSTILE, HOSTILE]],
    }),
  ],
  [
    'waitlistSignupEmail',
    waitlistSignupEmail({
      role: 'provider',
      email: HOSTILE,
      postcodeArea: HOSTILE,
      businessName: HOSTILE,
      services: HOSTILE,
      currentTool: HOSTILE,
      joinedAt: HOSTILE,
    }),
  ],
  ['generalWelcomeEmail', generalWelcomeEmail({ name: HOSTILE })],
  ['linkOnlyWelcomeEmail', linkOnlyWelcomeEmail({ name: HOSTILE, businessName: HOSTILE })],
  ['linkOnlyHatAddedEmail', linkOnlyHatAddedEmail({ name: HOSTILE, businessName: HOSTILE })],
  ['linkOnlyLiveEmail', linkOnlyLiveEmail({ name: HOSTILE, businessName: HOSTILE })],
  ['linkOnlyClientHatAddedEmail', linkOnlyClientHatAddedEmail({ name: HOSTILE })],
  [
    'linkOnlyGoLiveReminderEmail',
    linkOnlyGoLiveReminderEmail({ name: HOSTILE, businessName: HOSTILE, remaining: [HOSTILE] }),
  ],
  [
    'payoutFailedSupportEmail',
    payoutFailedSupportEmail({
      kind: 'transfer', provider: HOSTILE, amount: HOSTILE, booking: HOSTILE, why: HOSTILE, tries: HOSTILE, nextStep: HOSTILE,
    }),
  ],
  [
    'bankDisputeSupportEmail',
    bankDisputeSupportEmail({ title: HOSTILE, amount: HOSTILE, reason: HOSTILE, bookings: [HOSTILE], nextStep: HOSTILE }),
  ],
  [
    'moneySummaryEmail',
    moneySummaryEmail({
      failed: [{ title: HOSTILE, amount: HOSTILE }],
      owed: [{ title: HOSTILE, amount: HOSTILE }],
      refunds: [{ title: HOSTILE, amount: HOSTILE }],
      unsentRefunds: [{ title: HOSTILE, amount: HOSTILE }],
    }),
  ],
] as Array<[string, { subject: string; html: string }]>;

describe('email templates', () => {
  it.each(every())('%s never lets raw markup into the body', (_name, mail) => {
    expect(mail.html).not.toContain('<script');
    expect(mail.html).toContain('&lt;script&gt;');
  });

  it.each(every())('%s has a black background and white text by default', (_name, mail) => {
    expect(mail.html).toContain('<meta name="color-scheme" content="dark" />');
    expect(mail.html).toContain('<body class="body" bgcolor="#000000" style="background:#000000;');
    expect(mail.html).toContain('bgcolor="#000000" style="background:#000000;');
    expect(mail.html).toContain('html { background-color: #000000; }');
    expect(mail.html).toContain('color:#FFFFFF;');
    expect(mail.html).not.toContain('#F6F6F4');
  });

  it.each(every())('%s uses white pictures of words on black', (_name, mail) => {
    const black = mail.html.match(/<img class="ink-b"[^>]*>/g) ?? [];
    const white = mail.html.match(/<img class="ink-w"[^>]*>/g) ?? [];
    expect(black).toHaveLength(0);
    expect(white.length).toBeGreaterThan(0);
    const typeLinks = mail.html.match(/email-type\?[^"]*/g) ?? [];
    expect(typeLinks.every((l) => l.includes('&amp;k=w&amp;'))).toBe(true);
  });

  it.each(every())('%s emits a subject and a body', (_name, mail) => {
    expect(mail.subject.length).toBeGreaterThan(0);
    expect(mail.html.startsWith('<!DOCTYPE html>')).toBe(true);
  });

  // The regression itself: an ampersand in a name is ordinary, and it is the
  // character that made the double-escaping visible.
  it('keeps subject lines as plain text, not HTML', () => {
    expect(
      bookingConfirmationEmail({
        ...BOOKING,
        providerName: AMPERSAND,
        service: 'Gel manicure & art',
        date: 'Friday, 12 September 2026',
        time: '2:30 PM',
        location: '14 Rye Lane',
      }).subject,
    ).toBe('Booking confirmed — Gel manicure & art with Curls&Co');

    expect(providerWelcomeEmail({ name: 'Ada', businessName: AMPERSAND }).subject).toContain(
      AMPERSAND,
    );
    expect(providerWelcomeEmail({ name: 'Ada', businessName: AMPERSAND }).subject).not.toContain(
      '&amp;',
    );

    expect(
      supportRequestEmail({
        ticketRef: '#12',
        category: 'Booking Issue',
        reporter: `${AMPERSAND} — a@b.co`,
        description: 'x',
        rows: [],
      }).subject,
    ).toBe('#12 [Booking Issue] Curls&Co — a@b.co');
  });

  // ...while the same value is still escaped where it lands in HTML.
  it('escapes that same ampersand in the body', () => {
    expect(providerWelcomeEmail({ name: 'Ada', businessName: AMPERSAND }).html).toContain(
      'Curls&amp;Co',
    );
  });

  it('gives every email its own inbox preview line', () => {
    const previews = every().map(([, mail]) => {
      const match = mail.html.match(/mso-hide:all[^>]*>([^<]*)</);
      return match?.[1] ?? '';
    });
    for (const preview of previews) {
      expect(preview.length).toBeGreaterThan(10);
      // The masthead is what shows when there is no preheader at all.
      expect(preview).not.toContain('Beauty at your fingertips');
    }
    expect(new Set(previews).size).toBe(previews.length);
  });

  // The support report is the one email that goes to us, not to a user.
  it('does not tell the support inbox it has a CERVICED account', () => {
    const ops = supportRequestEmail({
      ticketRef: '#12',
      category: 'Other',
      reporter: 'a@b.co',
      description: 'x',
      rows: [],
    }).html;
    expect(ops).not.toContain('You&#39;re receiving this because you have a CERVICED account');
    expect(ops).not.toContain("You're receiving this because you have a CERVICED account");
    expect(ops).toContain('Support inbox');
  });
});

describe('booking confirmation money', () => {
  it('lists a promo code as the full price less the discount, with the same total', () => {
    // £65 service with £10 off: base_price is stored as £55.
    const { html } = bookingConfirmationEmail({ ...BOOKING, basePrice: 55, promoDiscount: 10, amountPaid: 64.99 });
    expect(html).toContain('£65.00');
    expect(html).toContain('Promo discount');
    expect(html).toContain('−£10.00');
    expect(html).toContain('£64.99');
  });

  it('lists a loyalty card reward the same way', () => {
    // £65 service, 50% off with the artist's card: base_price is stored as £32.50.
    const { html } = bookingConfirmationEmail({ ...BOOKING, basePrice: 32.5, loyaltyDiscount: 32.5, amountPaid: 34.99 });
    expect(html).toContain('£65.00');
    expect(html).toContain('Loyalty card');
    expect(html).toContain('−£32.50');
  });

  it('itemises the services, the platform fee and a pay-in-full total', () => {
    const { html } = bookingConfirmationEmail(BOOKING);
    expect(html).toContain('Lash bath');
    expect(html).toContain('Cerviced platform fee');
    expect(html).toContain('£74.99');
    expect(html).toContain('Paid in full');
    expect(html).toContain('Due at Appointment');
    expect(html).toContain('£0.00');
  });

  it('tells a client who paid in full that they paid, using the status the database stores', () => {
    const { html } = bookingConfirmationEmail({ ...BOOKING, paymentStatus: 'fully_paid' });
    expect(html).toContain('Paid in full');
    expect(html).toContain('>Paid<');
    expect(html).toContain('£74.99');
    expect(html).not.toContain('Awaiting payment');
    expect(html).not.toContain('Due to provider');
  });

  it('shows a deposit as what left the card and what remains', () => {
    const { html } = bookingConfirmationEmail({
      ...BOOKING,
      paymentType: 'deposit',
      paymentStatus: 'deposit_paid',
      depositAmount: 20,
      amountPaid: 21.99,
    });
    // £65 + £8 add-on + £1.99 fee = £74.99 total; £21.99 paid, £53.00 left.
    expect(html).toContain('Deposit paid');
    expect(html).toContain('>Paid (incl. fee)<');
    expect(html).toContain('£21.99');
    expect(html).toContain('Due at Appointment');
    expect(html).toContain('£53.00');
    expect(html).not.toContain('Due to provider');
  });

  it('lists a paid deposit under the total, with the payment', () => {
    const { html } = bookingConfirmationEmail({
      ...BOOKING,
      paymentType: 'deposit',
      paymentStatus: 'deposit_paid',
      depositAmount: 20,
      amountPaid: 21.99,
    });
    const depositLine = html.search(/>Deposit paid<\/td>\s*<td[^>]*>£20\.00</);
    expect(depositLine).toBeGreaterThan(-1);
    expect(depositLine).toBeGreaterThan(html.indexOf('>Total<'));
    expect(depositLine).toBeLessThan(html.indexOf('>Paid (incl. fee)<'));
  });

  it('leaves the deposit line out until the deposit is paid, and on a full payment', () => {
    const unpaid = bookingConfirmationEmail({
      ...BOOKING, paymentType: 'deposit', paymentStatus: 'pending', depositAmount: 20, amountPaid: 0,
    }).html;
    expect(unpaid).not.toMatch(/>Deposit paid<\/td>/);
    expect(bookingConfirmationEmail(BOOKING).html).not.toMatch(/>Deposit paid<\/td>/);
  });

  it('says what other emails a confirmed booking will bring, and only those', () => {
    const all = bookingConfirmationEmail({ ...BOOKING, whatNext: { reminder: true, addressComing: true } }).html;
    expect(all).toContain('What happens next');
    expect(all).toContain('We’ll email you a reminder the day before.');
    expect(all).toContain('Amara Lash Studio’s address comes by email before your appointment.');
    expect(all).toContain('If Amara Lash Studio has to cancel, we’ll email you straight away.');

    const neither = bookingConfirmationEmail({ ...BOOKING, whatNext: { reminder: false, addressComing: false } }).html;
    expect(neither).toContain('What happens next');
    expect(neither).not.toContain('a reminder the day before');
    expect(neither).not.toContain('address comes by email');
    expect(neither).toContain('has to cancel, we’ll email you');
  });

  it('leaves What happens next off a request that hasn’t been accepted yet', () => {
    const { html } = bookingConfirmationEmail({
      ...BOOKING, isRequest: true, whatNext: { reminder: true, addressComing: true },
    });
    expect(html).not.toContain('What happens next');
  });

  it('never calls a hand-added unpaid booking paid in full', () => {
    const { html } = bookingConfirmationEmail({
      ...BOOKING,
      serviceCharge: 0,
      amountPaid: 0,
      paymentType: 'full',
      paymentStatus: 'pending',
    });
    expect(html).not.toContain('Paid in full');
    expect(html).toContain('Awaiting payment');
    expect(html).not.toContain('platform fee');
    expect(html).toContain('£73.00');
  });

  it('says a booking the provider added is theirs to pay at the appointment, booked in by them', () => {
    const { html } = bookingConfirmationEmail({
      ...BOOKING,
      serviceCharge: 0,
      amountPaid: 0,
      paymentType: 'full',
      paymentStatus: 'pending',
      addedByProvider: true,
    });
    expect(html).toContain('Due at appointment');
    expect(html).not.toContain('Awaiting payment');
    // No "Paid £0.00" row: nothing was ever going to be paid through CERVICED.
    expect(html).not.toMatch(/>Paid<\/td>/);
    expect(html).toMatch(/>Due at Appointment<\/td>\s*<td[^>]*>£73\.00</);
    expect(html).toContain('Amara Lash Studio booked you in on CERVICED.');
    expect(html).not.toContain('because you booked on CERVICED');
  });

  // Link-only pros book on their own page: nothing sent to them may tell them
  // to add services, prices or availability, which they don't have here.
  it.each([
    ['linkOnlyWelcomeEmail', linkOnlyWelcomeEmail({ name: 'Ada', businessName: 'Ada Lashes' })],
    ['linkOnlyHatAddedEmail', linkOnlyHatAddedEmail({ name: 'Ada', businessName: 'Ada Lashes' })],
    ['linkOnlyLiveEmail', linkOnlyLiveEmail({ name: 'Ada', businessName: 'Ada Lashes' })],
    ['linkOnlyClientHatAddedEmail', linkOnlyClientHatAddedEmail({ name: 'Ada' })],
  ])('%s never asks a link-only pro for services, pricing or availability', (_name, mail) => {
    expect(mail.html).not.toMatch(/services &amp; pricing|availability|services and bookings/i);
  });

  it('lists the four link-only go-live steps in the welcome', () => {
    const { html } = linkOnlyWelcomeEmail({ name: 'Ada' });
    for (const step of LINK_ONLY_GO_LIVE_STEPS) expect(html).toContain(step);
  });

  it('counts only the steps still left in the reminder', () => {
    expect(linkOnlyGoLiveReminderEmail({ name: 'Ada', remaining: ['Add your logo'] }).subject)
      .toBe("You're one step from going live on CERVICED");
    const two = linkOnlyGoLiveReminderEmail({ name: 'Ada', remaining: ['Add your logo', 'Write your About'] });
    expect(two.subject).toBe("You're 2 steps from going live on CERVICED");
    expect(two.html).toContain('Write your About');
    expect(two.html).not.toContain('Set your opening hours');
  });
});

describe('fee payment request email', () => {
  const base = {
    name: 'Sam Lee', amount: '£15.00', feeLabel: 'no-show fee', providerName: AMPERSAND,
    service: 'Classic lash full set', payBy: 'Mon 26 Oct',
    payUrl: 'https://invoice.stripe.com/i/acct_1/test_abc?s=ap&x=1',
  };

  it('names the amount and provider in a plain-text subject', () => {
    expect(feePaymentRequestEmail(base).subject).toBe('Please pay your £15.00 no-show fee to Curls&Co');
  });

  it('escapes every caller value in the body, including the link', () => {
    const { html } = feePaymentRequestEmail({ ...base, providerName: HOSTILE, service: HOSTILE });
    expect(html).not.toContain('<script>');
    expect(html).toContain('href="https://invoice.stripe.com/i/acct_1/test_abc?s=ap&amp;x=1"');
    expect(html).toContain('Mon 26 Oct');
  });
});

describe('refundRequestedProviderEmail', () => {
  it('says the payout is on hold only when there is one', () => {
    const base = { clientName: 'Amy', service: 'Lash lift', date: '18 Oct', time: '2:30pm', reason: 'The provider cancelled' };
    expect(refundRequestedProviderEmail({ ...base, heldPence: 4500 }).html).toContain('Your £45.00 for this booking is on hold');
    expect(refundRequestedProviderEmail(base).html).not.toContain('on hold');
    expect(refundRequestedProviderEmail({ ...base, heldPence: 0 }).html).not.toContain('on hold');
  });
});

// These two are rendered to static HTML that Supabase fills in itself. What must
// survive is the literal placeholder: escaped or dropped, every user would get a
// code email with no code in it.
describe('Supabase Auth code emails', () => {
  for (const [name, email] of [
    ['signup', signupCodeEmail()],
    ['recovery', recoveryCodeEmail()],
    ['sign-in', signInCodeEmail()],
  ] as const) {
    it(`${name}: puts the code in the subject and the inbox preview`, () => {
      expect(email.subject).toContain('{{ .Token }}');
      expect(email.html).toMatch(/\{\{ \.Token \}\} is your CERVICED/);
    });

    it(`${name}: shows the code whole, with nothing in it that can fail to render`, () => {
      // Supabase has no fallback for a template that fails while rendering:
      // the old per-digit boxes needed `slice` on the token, which fails on a
      // token of another length, and then no email goes out at all.
      expect(email.html).toContain('>{{ .Token }}<');
      expect(email.html).not.toContain('slice .Token');
      expect(email.html).not.toMatch(/\{\{ if /);
    });

    it(`${name}: doesn't send someone to the app, since codes are entered on the website too`, () => {
      expect(email.html).toContain('Enter it on CERVICED');
      expect(email.html).not.toMatch(/\bapp\b/i);
    });

    it(`${name}: names the address and has no script`, () => {
      expect(email.html).toContain('{{ .Email }}');
      expect(email.html).not.toMatch(/<script/i);
    });
  }

  it('makes signup and reset different at a glance', () => {
    expect(signupCodeEmail().html).toContain('Here&#39;s your code');
    expect(recoveryCodeEmail().html).toContain('Here&#39;s your reset code');
    expect(signupCodeEmail().html).not.toContain('reset');
    expect(signInCodeEmail().html).toContain('Here&#39;s your sign-in code');
    expect(signInCodeEmail().html).not.toContain('reset');
  });

  it('does not tell someone they have an account when they may not', () => {
    expect(signupCodeEmail().html).not.toContain('you have a CERVICED account');
    expect(recoveryCodeEmail().html).not.toContain('you have a CERVICED account');
    expect(signInCodeEmail().html).not.toContain('you have a CERVICED account');
  });
});

describe('a request’s email', () => {
  const REQUEST = { ...BOOKING, isRequest: true, paymentStatus: 'authorised', clientEmail: 'sam@example.com' };

  it('says the request was sent, not that the booking is confirmed', () => {
    const { subject, html } = bookingConfirmationEmail(REQUEST);
    expect(subject).toBe('Request sent — Classic lash full set with Amara Lash Studio');
    expect(html).toContain('Request sent');
    expect(html).not.toContain('Booking confirmed');
  });

  it('says the money is held, not taken, and only charged if accepted', () => {
    const { html } = bookingConfirmationEmail(REQUEST);
    expect(html).toContain('Amara Lash Studio reviews every booking and will accept or decline it.');
    expect(html).toContain('£74.99 is held on your card, not taken. You’re only charged if it’s accepted.');
    expect(html).toContain('Held on your card');
    expect(html).not.toContain('Paid in full');
    expect(html).not.toContain('Awaiting payment');
  });

  it('holds only the deposit on a deposit request, with the rest due at the appointment', () => {
    const { html } = bookingConfirmationEmail({ ...REQUEST, paymentType: 'deposit', depositAmount: 20, amountPaid: 21.99 });
    expect(html).toContain('£21.99 is held on your card');
    expect(html).toContain('Due at Appointment');
    expect(html).toContain('£53.00');
  });

  it('mentions no hold on a free request', () => {
    const { html } = bookingConfirmationEmail({ ...REQUEST, paymentStatus: 'pending', amountPaid: 0 });
    expect(html).toContain('will accept or decline it.');
    expect(html).not.toContain('is held on your card');
  });

  it('calls an out-of-hours request what it is', () => {
    const { html } = bookingConfirmationEmail({ ...REQUEST, isOutOfHours: true });
    expect(html).toContain('Amara Lash Studio will accept or decline your out-of-hours request.');
    expect(html).not.toContain('reviews every booking');
  });

  it('calls an accepted request paid even while its hold is still being taken', () => {
    const { subject, html } = bookingConfirmationEmail({ ...BOOKING, paymentStatus: 'authorised' });
    expect(subject).toMatch(/^Booking confirmed/);
    expect(html).toContain('Paid in full');
    expect(html).not.toContain('Awaiting payment');
    expect(html).not.toContain('is held on your card');
  });
});

describe('the app box in a booking email', () => {
  it('leads with Manage booking when the booking has its private link', () => {
    const url = 'https://www.cerviced.co/booking/3f2a1c4e-0000-4000-8000-000000000001?k=abc_DEF-123';
    const { html } = bookingConfirmationEmail({ ...BOOKING, clientEmail: 'sam@example.com', manageUrl: url });
    expect(html).toContain(`href="${url}"`);
    expect(html).toContain('Manage booking');
    expect(html).toContain('Until then, use Manage booking to see, move or cancel it.');
  });


  it('says the app is coming soon, how to change or cancel until then, and lists the app’s benefits', () => {
    const { html } = bookingConfirmationEmail({ ...BOOKING, clientEmail: 'sam@example.com' });
    expect(html).toContain('The CERVICED app is coming soon');
    expect(html).toContain('Sign in with sam@example.com to see this booking, reschedule or cancel it, and message Amara Lash Studio.');
    expect(html).toContain('Until then, to change or cancel, email');
    expect(html).not.toContain('App Store');
    // The app isn't out yet, so no button that only opens it.
    expect(html).not.toContain('cerviced://home');
    expect(html).toContain('What you’ll get in the app');
    for (const benefit of BOOKING_EMAIL_APP_BENEFITS) expect(html).toContain(benefit);
  });
});

describe('a request that wasn’t accepted', () => {
  const base = {
    providerName: 'Amara Lash Studio', service: 'Classic lash full set',
    date: 'Wednesday, 14 October 2026', time: '2:30pm',
  };

  it('says the provider declined it and the hold is released, nothing taken', () => {
    const { subject, html } = requestNotAcceptedEmail({ ...base, money: { kind: 'released', amount: 68.65 } });
    expect(subject).toBe('Request declined — Classic lash full set with Amara Lash Studio');
    expect(html).toContain('Amara Lash Studio couldn’t accept your request for Classic lash full set on Wednesday, 14 October 2026 at 2:30pm.');
    expect(html).toContain('The £68.65 held on your card has been released. Nothing was taken.');
    expect(html).toContain('book another time with Amara Lash Studio on their CERVICED page');
    expect(html).not.toContain('App Store');
  });

  it('says an older, charged request is refunded, and says nothing about money on a free one', () => {
    expect(requestNotAcceptedEmail({ ...base, money: { kind: 'refunded', amount: 45 } }).html)
      .toContain('Your £45.00 is being refunded in full.');
    const free = requestNotAcceptedEmail({ ...base, money: { kind: 'none', amount: 0 } }).html;
    expect(free).not.toContain('held on your card');
    expect(free).not.toContain('refunded');
  });
});

describe('the address email', () => {
  const base = {
    providerName: 'Amara Lash Studio', service: 'Classic lash full set',
    date: 'Wednesday, 14 October 2026', time: '2:30pm', address: '12 Rose Street, Leeds LS1 4AB',
  };

  it('says where to go, with directions and a Maps link', () => {
    const { subject, html } = addressSharedEmail({ ...base, directions: 'Buzz flat 2' });
    expect(subject).toBe('The address for your Classic lash full set with Amara Lash Studio');
    expect(html).toContain('Amara Lash Studio has shared the address for your Classic lash full set on Wednesday, 14 October 2026 at 2:30pm.');
    expect(html).toContain('12 Rose Street, Leeds LS1 4AB');
    expect(html).toContain('Buzz flat 2');
    expect(html).toContain(`href="${mapsUrl(base.address).replace(/&/g, '&amp;')}"`);
    expect(html).toContain('reschedule or cancel it');
  });

  it('covers every service in a group booking', () => {
    expect(addressSharedEmail({ ...base, groupCount: 3 }).html)
      .toContain('the address for your 3 services, starting with Classic lash full set');
  });
});

describe('the reminder email', () => {
  const base = {
    providerName: 'Amara Lash Studio', service: 'Classic lash full set',
    date: 'Wednesday, 14 October 2026', time: '2:30pm', dueAtAppointment: 0,
  };

  it('says it’s tomorrow, where, and what’s due', () => {
    const { subject, html } = appointmentReminderEmail({
      ...base, daysAhead: 1, where: { kind: 'venue', address: '12 Rose Street' }, dueAtAppointment: 53,
    });
    expect(subject).toBe('Tomorrow: Classic lash full set with Amara Lash Studio at 2:30pm');
    expect(html).toContain('See you tomorrow');
    expect(html).toContain('12 Rose Street');
    expect(html).toContain('Due at appointment');
    expect(html).toContain('£53.00');
    expect(html).toContain('Open in Maps');
    expect(html).toContain('Please read Amara Lash Studio’s policies before your appointment.');
  });

  it('uses the provider’s own instructions, and says nothing is due once paid', () => {
    const { html } = appointmentReminderEmail({
      ...base, daysAhead: 2, where: { kind: 'not_yet' }, instructions: '  Come with clean lashes.\n No caffeine. ',
    });
    expect(html).toContain('See you in 2 days');
    expect(html).toContain('Come with clean lashes. No caffeine.');
    expect(html).toContain('Shared before your appointment');
    expect(html).not.toContain('Due at appointment');
    expect(html).not.toContain('Open in Maps');
  });

  it('says a mobile provider comes to the client', () => {
    const { html } = appointmentReminderEmail({ ...base, daysAhead: 1, where: { kind: 'mobile', address: '1 High St' } });
    expect(html).toContain('Amara Lash Studio comes to you at 1 High St');
    expect(html).not.toContain('Open in Maps');
  });
});

describe('the email about a form to fill in', () => {
  const base = {
    providerName: 'Amara Lash Studio', service: 'Classic lash full set',
    date: 'Wednesday, 6 January 2027', time: '2:30pm',
    formUrl: 'https://www.cerviced.co/booking/1?k=2&form=1',
  };

  it('says who requires it, for which appointment, and by when', () => {
    const { subject, html } = formToFillInEmail({ ...base, dueBy: 'Tuesday, 5 January 2027 at 2:30pm' });
    expect(subject).toBe('A form from Amara Lash Studio for your Classic lash full set');
    expect(html).toContain('Amara Lash Studio requires this form to be filled in before your appointment on Wednesday, 6 January 2027 at 2:30pm.');
    expect(html).toContain('Please fill it in by Tuesday, 5 January 2027 at 2:30pm.');
    expect(html).toContain('Fill in your form');
    expect(html).toContain('href="https://www.cerviced.co/booking/1?k=2&amp;form=1"');
  });

  it('names no deadline when there isn’t one', () => {
    expect(formToFillInEmail(base).html).not.toContain('Please fill');
  });

  it('covers several forms in one email', () => {
    const { subject, html } = formToFillInEmail({ ...base, formCount: 2 });
    expect(subject).toBe('2 forms from Amara Lash Studio for your Classic lash full set');
    expect(html).toContain('requires these 2 forms to be filled in');
    expect(html).toContain('Fill in your forms');
  });

  it('says a deadline in UK time, summer and winter', () => {
    expect(formatUkMoment('2027-01-05T14:30:00Z')).toBe('Tuesday, 5 January 2027 at 2:30pm');
    expect(formatUkMoment('2027-07-06T23:15:00Z')).toBe('Wednesday, 7 July 2027 at 12:15am');
    expect(formatUkMoment('soon')).toBeNull();
  });
});

describe('the email once a booking has moved', () => {
  const base = {
    providerName: 'Amara Lash Studio', service: 'Classic lash full set',
    date: 'Wednesday, 14 October 2026', time: '2:30pm',
    was: { date: 'Monday, 12 October 2026', time: '11:00am' }, reference: 'CRV-7K2QMX',
    where: { kind: 'venue' as const, address: '12 Rose Street' }, dueAtAppointment: 53,
  };

  it('is a confirmation of the new time, with the old one crossed out', () => {
    const { subject, html } = bookingRescheduledEmail({
      ...base, manageUrl: 'https://www.cerviced.co/booking/1?k=2', whatNext: { reminder: true, addressComing: false },
    });
    expect(subject).toBe('Your booking has been rescheduled — Classic lash full set with Amara Lash Studio');
    expect(html).toContain('Your booking has been rescheduled');
    expect(html).toContain('Here is your confirmation.');
    expect(html).toContain('Wed<br />14 Oct');
    expect(html).toContain('<s>Monday, 12 October 2026 &middot; 11:00am</s>');
    expect(html).toContain('£53.00');
    expect(html).toContain('Open in Maps');
    expect(html).toContain('Manage booking');
    expect(html).toContain('We’ll email you a reminder the day before.');
  });

  it('keeps an address that isn’t shared yet out, and promises no reminder that won’t come', () => {
    const { html } = bookingRescheduledEmail({
      ...base, where: { kind: 'not_yet' }, dueAtAppointment: 0, whatNext: { reminder: false, addressComing: true },
    });
    expect(html).toContain('Shared before your appointment');
    expect(html).toContain('address comes by email before your appointment');
    expect(html).toContain('Nothing');
    expect(html).not.toContain('Open in Maps');
    expect(html).not.toContain('a reminder the day before');
  });

  it('covers services moved together, without one service’s amount standing for all', () => {
    const { html } = bookingRescheduledEmail({ ...base, groupCount: 3, dueAtAppointment: null });
    expect(html).toContain('Classic lash full set and 2 more with Amara Lash Studio');
    expect(html).not.toContain('Due at appointment');
    expect(html).not.toContain('To pay');
  });
});

describe('the When tile', () => {
  const booking = {
    providerName: 'Glo Installs', service: 'Cornrows', date: 'Thursday, 24 December 2026', time: '7:30pm',
    location: '12 Rose Street', reference: 'CRV-1', basePrice: 40, addOns: [], serviceCharge: 0, depositAmount: 0,
    amountPaid: 40, paymentType: 'full', paymentStatus: 'fully_paid',
  };

  it('draws the day, date and time as one block at one size', () => {
    for (const html of [
      bookingConfirmationEmail(booking).html,
      bookingRescheduledEmail({
        ...booking, was: { date: 'Monday, 21 December 2026', time: '11:00am' },
        where: { kind: 'venue' as const, address: '12 Rose Street' }, dueAtAppointment: 0,
      }).html,
    ]) {
      const block = html.match(/<p[^>]*>Thu<br \/>24 Dec<br \/>7:30pm<\/p>/)?.[0] ?? '';
      expect(block).toContain('font-size:28px');
    }
  });
});

describe('the Manage booking button', () => {
  const booking = {
    providerName: 'Glo Installs', service: 'Cornrows', date: 'Thursday, 24 December 2026', time: '7:30pm',
    location: '12 Rose Street', reference: 'CRV-1', basePrice: 40, addOns: [], serviceCharge: 0, depositAmount: 0,
    amountPaid: 40, paymentType: 'full', paymentStatus: 'fully_paid', manageUrl: 'https://www.cerviced.co/booking/1?k=2',
  };

  it('is outlined, like the address email’s, so dark mode can’t hide it', () => {
    for (const html of [
      bookingConfirmationEmail(booking).html,
      bookingRescheduledEmail({
        ...booking, was: { date: 'Monday, 21 December 2026', time: '11:00am' },
        where: { kind: 'venue' as const, address: '12 Rose Street' }, dueAtAppointment: 0,
      }).html,
    ]) {
      const cell = html.match(/<td[^>]*>\s*<a href="https:\/\/www\.cerviced\.co\/booking\/1\?k=2"/)?.[0] ?? '';
      expect(cell).toContain('border:1px solid');
      expect(cell).toContain('bgcolor="#000000"');
    }
  });
});

describe('promising the day-before reminder in a confirmation', () => {
  it('only when the once-a-day job will still pick the booking up', () => {
    expect(dayBeforeReminderComing('2026-11-27', '2026-11-25')).toBe(true);
    expect(dayBeforeReminderComing('2026-12-20', '2026-11-25')).toBe(true);
    // Tomorrow: the 08:00 run may already have gone.
    expect(dayBeforeReminderComing('2026-11-26', '2026-11-25')).toBe(false);
    expect(dayBeforeReminderComing('2026-11-25', '2026-11-25')).toBe(false);
  });
});

describe('which reminder is emailed', () => {
  it('is the day-before one, for every client', () => {
    expect(EMAILED_REMINDER_TIMING).toBe('24h');
  });
});

describe('a reminder’s window', () => {
  it('is only the days before the appointment the reminder is for', () => {
    expect(reminderIsDue('2026-11-26', '2026-11-25', 1)).toBe(true);
    expect(reminderIsDue('2026-11-27', '2026-11-25', 1)).toBe(false);
    expect(reminderIsDue('2026-11-27', '2026-11-25', 2)).toBe(true);
    expect(reminderIsDue('2026-11-25', '2026-11-25', 1)).toBe(false);
    expect(reminderIsDue('2026-11-24', '2026-11-25', 3)).toBe(false);
  });

  it('counts the day in London, not UTC', () => {
    // 23:30 UTC on 30 June is already 1 July in London (BST).
    expect(londonToday(new Date('2026-06-30T23:30:00Z'))).toBe('2026-07-01');
    expect(londonToday(new Date('2026-12-31T23:30:00Z'))).toBe('2026-12-31');
  });
});

describe('internal email footers', () => {
  it('says where each one came from', () => {
    const app = supportRequestEmail({ ticketRef: '#1', category: 'Other', reporter: 'x', description: 'x', rows: [] });
    const site = supportRequestEmail({ ticketRef: '#2', category: 'Website · A booking', reporter: 'x', description: 'x', rows: [], source: 'website' });
    const waitlist = waitlistSignupEmail({ role: 'client', email: 'a@b.co', postcodeArea: 'SE15', booksMost: 'nails', joinedAt: 'now' });
    expect(app.html).toContain('Filed from Report a Problem in the CERVICED app.');
    expect(site.html).toContain('Sent from the contact form on cerviced.co.');
    expect(site.html).not.toContain('Report a Problem');
    expect(waitlist.html).toContain('Sent when someone joins the waitlist on cerviced.co.');
  });

  it('names a provider sign-up by their business and a client by their email', () => {
    expect(
      waitlistSignupEmail({ role: 'provider', email: 'a@b.co', postcodeArea: 'SE15', businessName: 'Curls&Co', joinedAt: 'now' }).subject,
    ).toBe('Waitlist: new provider in SE15 — Curls&Co');
    expect(
      waitlistSignupEmail({ role: 'client', email: 'a@b.co', postcodeArea: 'E8', joinedAt: 'now' }).subject,
    ).toBe('Waitlist: new client in E8 — a@b.co');
  });
});

describe('pictures in emails', () => {
  const ours = 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/portfolio/p1/a.jpg';
  const booking = {
    providerName: 'Amara Lash Studio', service: 'Classic lash full set', date: 'Wednesday, 14 October 2026', time: '2:30pm',
    location: '12 Rose Street', reference: 'CRV-1', basePrice: 65, addOns: [], serviceCharge: 0, depositAmount: 0,
    amountPaid: 65, paymentType: 'full', paymentStatus: 'fully_paid',
  };

  it('shows a photo from our own storage', () => {
    // Cropped to the oval's shape by the storage transform, at three times the size.
    expect(bookingConfirmationEmail({ ...booking, photoUrl: ours }).html).toContain(
      'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/render/image/public/portfolio/p1/a.jpg?width=630&amp;height=1050&amp;resize=cover',
    );
  });

  it("leaves nothing behind when the photo in the oval doesn't load", () => {
    const html = bookingConfirmationEmail({ ...booking, photoUrl: ours }).html;
    const img = html.match(/<img[^>]*render\/image\/public\/portfolio\/p1\/a\.jpg[^>]*>/)?.[0] ?? '';
    expect(img).toContain('border-radius:50%');
    expect(img).not.toMatch(/background/);
    // No set height, so a photo that fails to load folds away.
    expect(img).not.toMatch(/height="/);
    expect(img).toContain('height:auto');
  });

  it('leaves the oval out entirely when the provider has no photo', () => {
    const html = bookingConfirmationEmail({ ...booking, photoUrl: null }).html;
    expect(html).not.toContain('border-radius:50%');
  });

  it('never loads a picture from anyone else\'s server', () => {
    const html = bookingConfirmationEmail({ ...booking, photoUrl: 'https://tracker.example.com/open.gif' }).html;
    expect(html).not.toContain('tracker.example.com');
  });

  it('drops a link that could break out of the style attribute', () => {
    const sneaky = `${ours}');background:url('https://evil.example/x`;
    const html = linkOnlyLiveEmail({ name: 'Ada', logoUrl: sneaky }).html;
    expect(html).not.toContain('evil.example');
  });
});

describe('the provider logo', () => {
  const logo = 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/p1/logo.png';

  it('sits beside their page link in the live email', () => {
    const html = linkOnlyLiveEmail({ name: 'Ada', businessName: 'Ada Lashes', logoUrl: logo, pageUrl: 'https://www.cerviced.co/@adalashes' }).html;
    expect(html).toContain('render/image/public/provider-logos/p1/logo.png?width=348&amp;height=348');
    expect(html).toContain('cerviced.co/<br />@adalashes');
    expect(html).toContain('Clients see');
  });

  it('falls back to the tiles when there is no logo an email can show', () => {
    const html = linkOnlyLiveEmail({ name: 'Ada', logoUrl: null, pageUrl: 'https://www.cerviced.co/@adalashes' }).html;
    expect(html).not.toContain('Clients see');
    expect(html).toContain('Keep it fresh');
  });

  it('opens the welcome on our photos until they add a logo', () => {
    expect(providerWelcomeEmail({ name: 'Ada', logoUrl: logo }).html).toContain('render/image/public/provider-logos/p1/logo.png');
    expect(providerWelcomeEmail({ name: 'Ada' }).html).toContain('brand/cornrows.jpg');
  });
});

describe('Bakbak as pictures of the words', () => {
  it('draws the headline as an image, with the words as its alt text', () => {
    const html = refundEmail({ providerName: 'Amara', service: 'Lashes', date: 'Wed 14 Oct', amount: 74.99 }).html;
    expect(html).toContain('functions/v1/email-type?t=YOUR%20REFUND%20IS%20ON%20ITS%20WAY&amp;s=27');
    expect(html).toContain('alt="Your refund is on its way"');
    // The amount too, but never a code, which people need to copy.
    expect(html).toContain('email-type?t=%C2%A374.99');
    expect(signupCodeEmail().html).not.toContain('email-type?t=%7B%7B');
  });

  it('falls back to text for anything the font cannot draw', () => {
    const html = clientWelcomeEmail({ name: 'Zoë🌸 Smith' }).html;
    expect(html).not.toMatch(/email-type\?t=WELCOME%2C/);
    expect(html).toContain('<h1');
  });
});

describe('image links stay safe', () => {
  it('signs every Bakbak link, and draws nothing without a secret', () => {
    expect(refundEmail({ providerName: 'A', service: 'B', date: 'C', amount: 1 }).html).toMatch(/email-type\?t=[^"]*&amp;sig=[0-9a-f]{32}/);
  });

  it('keeps personal headlines as text', () => {
    const html = refundRequestedProviderEmail({ clientName: 'Sarah Jones', service: 'Lashes', date: 'Wed', time: '2pm', reason: 'r' }).html;
    expect(html).not.toContain('SARAH');
    expect(html).toContain('<h1');
  });

  it('refuses a storage link that steps out of its folder', () => {
    const base = 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/';
    for (const bad of [`${base}../../functions/v1/x.png`, `${base}%2E%2E/x.png`, `${base}a//b.png`]) {
      expect(linkOnlyLiveEmail({ name: 'Ada', logoUrl: bad }).html).not.toContain('render/image');
    }
  });
});

describe('buttons that work in Gmail', () => {
  it('never links a button straight to the app, which Gmail removes', () => {
    for (const [name, mail] of every()) {
      expect([name, mail.html.includes('href="cerviced://')]).toEqual([name, false]);
    }
  });

  it('sends app buttons through the cerviced.co page that opens the app', () => {
    expect(clientWelcomeEmail({ name: 'Ada' }).html).toContain('href="https://www.cerviced.co/open/?to=home"');
    expect(providerWelcomeEmail({ name: 'Ada' }).html).toContain('href="https://www.cerviced.co/open/?to=provider/profile"');
  });
});

describe('the welcome logo', () => {
  const logo = 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/provider-logos/p1/logo.png';
  it('is just a circle at the top, with the step boxes under it', () => {
    const html = linkOnlyWelcomeEmail({ name: 'Ada', logoUrl: logo }).html;
    expect(html).toContain('logo.png?width=420&amp;height=420');
    expect(html).not.toContain('By name, area and speciality');
    expect(html.indexOf('logo.png')).toBeLessThan(html.indexOf('Step 1'));
  });
});

describe('theWeeklyEmail', () => {
  const STORAGE = 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/portfolio/a.jpg';
  const look = { imageUrl: STORAGE, caption: 'Glazed chrome', providerName: 'Nails by Ria', slug: 'nailsbyria' };

  it('leaves out every section it has nothing for', () => {
    const { html } = theWeeklyEmail({ dateLabel: '4 jan', hero: look, looks: [], due: null, free: [], newArtists: [] });
    expect(html).toContain('Glazed chrome, by Nails by Ria.');
    expect(html).not.toContain('three more to save');
    expect(html).not.toContain("you're due");
    expect(html).not.toContain('free this week');
    expect(html).not.toContain('new on cerviced');
  });

  it("never says the reader said yes to it", () => {
    const { html } = theWeeklyEmail({ dateLabel: '4 jan', hero: look, looks: [look], due: null, free: [], newArtists: [] });
    expect(html).not.toMatch(/said yes/i);
    expect(html).toContain('notification settings');
  });

  it('links to the artist page and only loads photos from our own storage', () => {
    const { html } = theWeeklyEmail({
      dateLabel: '4 jan',
      hero: look,
      looks: [{ ...look, imageUrl: 'https://elsewhere.example/a.jpg' }],
      due: null, free: [], newArtists: [],
    });
    expect(html).toContain('https://www.cerviced.co/@nailsbyria');
    expect(html).not.toContain('elsewhere.example');
    expect(html).not.toContain('three more to save');
  });
});
