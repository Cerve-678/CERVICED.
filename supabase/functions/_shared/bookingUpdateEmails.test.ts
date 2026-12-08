import { addressSharedEmail, appointmentReminderEmail, bookingCancelledEmail, feeChargedEmail, infoPackEmail, refundEmail } from './emailTemplates.ts';

// The emails a client who booked on the website gets for what the app shows
// as notifications: a cancellation, a fee, a refund, an Info Pack.

const common = { providerName: 'Halo Lash & Brow', service: 'Classic Lash Set', date: 'Friday, 5 December 2026', time: '2:30pm' };

describe('infoPackEmail', () => {
  it('shows the pack in full, escaped, with its line breaks', () => {
    const { subject, html } = infoPackEmail({
      ...common,
      title: 'Before your appointment',
      content: 'Come with clean lashes\n\nNo <b>mascara</b> & no oils',
    });
    expect(subject).toBe('Before your appointment from Halo Lash & Brow');
    expect(html).toContain('Come with clean lashes<br /><br />No &lt;b&gt;mascara&lt;/b&gt; &amp; no oils');
    expect(html).not.toContain('<b>mascara</b>');
  });

  it('falls back to "Info Pack" when the pack has no title', () => {
    expect(infoPackEmail({ ...common, title: '  ', content: 'x' }).subject).toBe('Info Pack from Halo Lash & Brow');
  });
});

describe('feeChargedEmail', () => {
  it('names the fee, the amount and the reference, and where to dispute it without the app', () => {
    const { subject, html } = feeChargedEmail({ ...common, feeLabel: 'no-show fee', amount: 25, reference: 'CRV-AB12CD' });
    expect(subject).toBe('£25.00 no-show fee from Halo Lash & Brow');
    expect(html).toContain('CRV-AB12CD');
    expect(html).toContain('dispute it within 7 days');
    expect(html).toContain('support@cerviced.co');
  });
});

describe('refundEmail', () => {
  it('says how much is coming back and how long it takes', () => {
    const { subject, html } = refundEmail({ ...common, amount: 16.99 });
    expect(subject).toBe('Your £16.99 refund is on its way');
    expect(html).toContain('5–10 working days');
  });
});

describe('bookingCancelledEmail', () => {
  it('says which booking was cancelled without saying who cancelled it', () => {
    const { html } = bookingCancelledEmail(common);
    expect(html).toContain('Your Classic Lash Set with Halo Lash &amp; Brow on Friday, 5 December 2026 at 2:30pm has been cancelled.');
  });

  it('counts a group booking', () => {
    expect(bookingCancelledEmail({ ...common, groupCount: 3 }).html).toContain('Your 3 services with');
  });
});

describe('the Manage booking link', () => {
  const url = 'https://www.cerviced.co/booking/3f2a1c4e-0000-4000-8000-000000000001?k=abc_DEF-123';

  it('puts the button in the address, reminder and Info Pack emails, and says what it does', () => {
    const emails = [
      addressSharedEmail({ ...common, address: '12 Rose Street', manageUrl: url }).html,
      appointmentReminderEmail({ ...common, daysAhead: 1, where: { kind: 'not_yet' }, dueAtAppointment: 0, manageUrl: url }).html,
      infoPackEmail({ ...common, title: 'Aftercare', content: 'x', manageUrl: url }).html,
    ];
    for (const html of emails) {
      expect(html).toContain(`href="${url}"`);
      expect(html).toContain('Manage booking');
      expect(html).toContain('use Manage booking to see, move or cancel it');
    }
  });

  it('keeps the support line when there is no link', () => {
    const html = addressSharedEmail({ ...common, address: '12 Rose Street' }).html;
    expect(html).not.toContain('Manage booking');
    expect(html).toContain('to change or cancel, email');
  });
});
