// supabase/functions/_shared/emailTemplates.ts
// The app's transactional email templates, server-side.
//
// These used to live in src/services/emailService.ts and were rendered on the
// device, which meant the phone decided what our emails said and — worse — an
// email only got sent if the app stayed open long enough to send it. A booking
// confirmation that depends on the user not switching apps is not a
// confirmation. They live here now so the server owns both the wording and
// the sending.
//
// ESCAPING IS DONE HERE, not by the caller. Every value handed in is a name,
// service, address or free-typed report, and callers pass it RAW.
//
// It used to be the other way round — each function escaped before calling —
// and that quietly corrupted every subject line built from one of those
// values: a service called "Gel manicure & art" went out as
// "Booking confirmed — Gel manicure &amp; art", because a subject line is
// plain text and escaping it once for the body escaped it for the inbox too.
// A template knows which of its own interpolations are HTML and which are the
// subject; a caller cannot. So the escaping lives with that knowledge.
//
// ---------------------------------------------------------------------------
// The design: one letterhead, many letters
// ---------------------------------------------------------------------------
// The previous versions were structurally identical to each other — every
// email was the same white card with a display title, a small caps line under
// it, a paragraph, a tinted panel and a pill. A welcome, a booking receipt and
// a "your password changed" security notice all arrived looking like the same
// message, which is the one thing a transactional email must not do: the shape
// of the mail should tell you what it is before you read a word of it.
//
// So the shell is now shared and the CONTENT is what differs:
//
//   • A masthead on the page ground — the real brand mark, then the wordmark.
//     Branded before you reach the message, and before any image loads.
//   • A sheet with an accent cap — a solid bar of the hat's accent across the
//     top of the white sheet. It is a background colour, not an image, so it
//     survives blocked images and Outlook alike (Outlook drops the corner
//     radius and renders it square, which is a fine outcome).
//   • Eyebrow ABOVE the headline, not below it. The eyebrow classifies the
//     email ("Security notice", "Booking confirmed"); the headline states the
//     thing. The old order put an uppercase, letterspaced, bold accent
//     "HI SARAH" under the title, which spent the loudest type in the message
//     on a greeting.
//   • A hero module chosen per email rather than one generic panel: the
//     booking leads with the appointment, the claim email leads with the code,
//     the welcomes lead with a list of what to do next.
//   • A preheader on every template. Without one, the inbox preview line for
//     every email we send is the masthead — "CERVICED Beauty at your
//     fingertips" — which is the same for all of them and says nothing.
//
// Headline emoji were removed. They render inconsistently across clients,
// carry no meaning the words don't already, and read as decoration next to
// BakbakOne. Subject lines keep theirs — that is an inbox/open-rate decision,
// not a design one.
//
// ---------------------------------------------------------------------------
// Palette
// ---------------------------------------------------------------------------
// These are the app's own colours (src/constants/theme.ts, documented in
// DESIGN_SYSTEM.md), not an email-only invention.
//
// There are two palettes because the app has two hats, and an email belongs to
// the hat it is about: a client email is plum, a provider email is chocolate.
// Both are the LIGHT-mode values only, on purpose. Email clients' dark modes
// range from no support at all to inverting the whole message unasked, so a
// template that tries to follow the reader's theme reliably renders worse than
// one that commits to a single ground.
//
// rgba() tokens are pre-flattened to hex against the surface they actually sit
// on — Outlook drops rgba() outright and would leave the element transparent.

import { escapeHtml as esc } from './escapeHtml.ts';
import type { MoneySummaryLine } from './payoutRetry.ts';

// Every email is light only, whatever the reader's mail app is set to (user,
// 2026-10-19). The two meta tags in each <head> cover Apple Mail and iOS Mail;
// this CSS form is what some other clients read instead. Gmail's and
// Outlook's apps can still force-darken a message regardless — nothing an
// email sends can switch that off.
const LIGHT_ONLY_CSS = ':root { color-scheme: light only; supported-color-schemes: light only; }';

interface EmailPalette {
  bg: string;
  surface: string;
  card: string;
  accent: string;
  /** Drawn ON TOP of a solid accent fill — never a hardcoded white. */
  onAccent: string;
  text: string;
  sub: string;
  border: string;
}

/** Client hat — clientLightTheme. */
const CLIENT: EmailPalette = {
  bg:       '#FBF7F8',
  surface:  '#F3EEF0',
  card:     '#FFFFFF',
  accent:   '#4A2340', // plum
  onAccent: '#FFFFFF',
  text:     '#000000',
  sub:      '#8F7789', // rgba(74,35,64,0.62) flattened onto white
  border:   '#E6E0E4', // rgba(74,35,64,0.14) flattened onto white
};

/** Provider hat — lightTheme. Also the account-level default. */
const PROVIDER: EmailPalette = {
  bg:       '#F5F1EC',
  surface:  '#EDE8E2',
  card:     '#FFFFFF',
  accent:   '#5C4033', // dark chocolate brown
  onAccent: '#FFFFFF',
  text:     '#000000',
  sub:      '#7E6667',
  border:   '#EDEAEA', // rgba(126,102,103,0.14) flattened onto white
};

// The app's two fonts (DESIGN_SYSTEM.md: uppercase/display → BakbakOne,
// sentences → Jura), each with a real fallback stack. Apple Mail honours the
// webfont link and most CERVICED mail is read on an iPhone; Gmail strips it
// and lands on the fallback, which is why the stacks matter more than the
// @import does.
const DISPLAY = "'Bakbak One', 'Arial Black', Impact, sans-serif";
const BODY = "'Jura', 'Trebuchet MS', Verdana, sans-serif";

const FONT_LINK =
  'https://fonts.googleapis.com/css2?family=Bakbak+One&family=Prata&family=Jura:wght@400;600;700&display=swap';

const SUPPORT_ADDRESS = 'support@cerviced.co';

// Brand assets live in the `public` bucket rather than being attached or
// inlined: Gmail strips data: URIs, and an attachment is a spam signal.
// Hosted URLs are the only thing that reliably renders.
const BRAND_ASSETS =
  'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/public/brand';

/** The real mark — assets/CVD.png, resized to 400px. */
const BRAND_MARK = `${BRAND_ASSETS}/cerviced-mark.png`;

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------

/**
 * The inbox preview line, hidden inside the message itself.
 *
 * The padding characters after it are deliberate: without them the client
 * pulls the next visible text into the preview and the preheader runs
 * straight into "CERVICED Beauty at your fingertips".
 */
function preheader(text: string) {
  const pad = '&#8199;&#65279;&#847; '.repeat(30);
  return `
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:transparent;opacity:0;">${text}</div>
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:transparent;opacity:0;">${pad}</div>`;
}

/**
 * The letterhead: masthead on the page ground, white sheet under an accent
 * cap, then the footer. Every transactional email is this shell plus content.
 */
function letter(
  P: EmailPalette,
  opts: {
    preview: string;
    content: string;
    /**
     * Who is reading. Everything here goes to a user except the support
     * report, which lands in our own inbox — and telling ourselves we're
     * receiving it "because you have a CERVICED account", above a support
     * address that is the recipient, is nonsense.
     */
    audience?: 'user' | 'internal' | 'alert';
    /** The internal footer's last line: where this came from. Plain text. */
    footnote?: string;
  },
) {
  const footer = opts.audience === 'internal' || opts.audience === 'alert'
    ? `
          <p style="font-family:${BODY};color:${P.sub};font-size:11px;letter-spacing:2.5px;text-transform:uppercase;">Support inbox</p>
          <p style="font-family:${BODY};color:${P.sub};font-size:11px;line-height:1.7;padding-top:12px;">${opts.audience === 'alert'
            ? 'Sent automatically when money in CERVICED needs a person.'
            : esc(opts.footnote ?? 'Filed from Report a Problem in the CERVICED app. Reply to reach the reporter.')}</p>`
    : `
          <p style="font-family:${BODY};color:${P.sub};font-size:11px;letter-spacing:2.5px;text-transform:uppercase;">Beauty at your fingertips</p>
          <p style="font-family:${BODY};color:${P.sub};font-size:12px;line-height:1.7;padding-top:14px;">Questions? <a href="mailto:${SUPPORT_ADDRESS}" style="color:${P.accent};text-decoration:underline;">${SUPPORT_ADDRESS}</a></p>
          <p style="font-family:${BODY};color:${P.sub};font-size:11px;line-height:1.7;padding-top:10px;">You're receiving this because you have a CERVICED account.<br />&copy; CERVICED &middot; cerviced.co</p>`;
  return `<!DOCTYPE html>
<html lang="en" style="color-scheme:light only;">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light only" />
  <meta name="supported-color-schemes" content="light only" />
  <link href="${FONT_LINK}" rel="stylesheet" />
  <style>
    @import url('${FONT_LINK}');
    * { margin: 0; padding: 0; box-sizing: border-box; }
    ${LIGHT_ONLY_CSS}
    body { background-color: ${P.bg}; font-family: ${BODY}; }
    a { color: ${P.accent}; }
  </style>
</head>
<body style="background:${P.bg};margin:0;padding:0;font-family:${BODY};">${preheader(opts.preview)}
  <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="background:${P.bg};">
    <tr><td align="center" style="padding:36px 16px 44px;">
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="max-width:560px;">

        <!-- Masthead -->
        <tr><td align="center" style="padding-bottom:26px;">
          <img src="${BRAND_MARK}" alt="CERVICED" width="60" height="60" style="display:block;width:60px;height:60px;border-radius:16px;" />
          <div style="font-family:${DISPLAY};font-size:21px;letter-spacing:7px;color:${P.accent};line-height:1.2;padding-top:14px;">CERVICED</div>
        </td></tr>

        <!-- Sheet, capped in the hat's accent -->
        <tr><td>
          <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="background:${P.accent};border-radius:20px;">
            <tr><td style="padding-top:6px;font-size:0;line-height:0;">
              <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="background:${P.card};border-radius:0 0 20px 20px;">
                <tr><td style="padding:36px 30px 34px;">${opts.content}
                </td></tr>
              </table>
            </td></tr>
          </table>
        </td></tr>

        <!-- Footer -->
        <tr><td align="center" style="padding-top:30px;">
          <div style="height:1px;line-height:1px;font-size:0;background:${P.border};margin-bottom:22px;">&nbsp;</div>${footer}
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

// ---------------------------------------------------------------------------
// Content blocks
// ---------------------------------------------------------------------------
// Shared so the templates below stay readable and can't drift apart one inline
// style at a time.

/** Classifies the email. Always sits above the headline. */
function eyebrow(P: EmailPalette, label: string) {
  return `
      <p style="font-family:${DISPLAY};color:${P.accent};font-size:11px;letter-spacing:2.6px;text-transform:uppercase;line-height:1.4;margin-bottom:12px;">${label}</p>`;
}

function headline(P: EmailPalette, title: string) {
  return `
      <h1 style="font-family:${DISPLAY};color:${P.text};font-size:27px;letter-spacing:0.4px;line-height:1.24;margin-bottom:18px;">${title}</h1>`;
}

function lede(P: EmailPalette, html: string) {
  return `
      <p style="font-family:${BODY};color:${P.text};font-size:15px;line-height:1.75;margin-bottom:26px;">${html}</p>`;
}

/** A tinted panel with a caps label — the base every hero module sits in. */
function panel(P: EmailPalette, label: string, inner: string, padBottom = 22) {
  return `
      <div style="background:${P.surface};border-radius:16px;padding:22px 24px ${padBottom}px;margin-bottom:26px;">
        <p style="font-family:${DISPLAY};color:${P.accent};font-size:11px;letter-spacing:2.4px;text-transform:uppercase;line-height:1.4;margin-bottom:14px;">${label}</p>${inner}
      </div>`;
}

/** Ticked list — "here is what you can now do". */
function checklistPanel(P: EmailPalette, label: string, items: string[]) {
  const rows = items
    .map(
      (item) => `
          <tr>
            <td width="22" valign="top" style="padding:7px 0;font-family:${BODY};color:${P.accent};font-size:14px;line-height:1.5;">&#10003;</td>
            <td valign="top" style="padding:7px 0;font-family:${BODY};color:${P.text};font-size:14px;line-height:1.5;">${item}</td>
          </tr>`,
    )
    .join('');
  return panel(
    P,
    label,
    `
        <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">${rows}
        </table>`,
    18,
  );
}

/** Numbered list — "here is what to do next, in order". */
function stepsPanel(P: EmailPalette, label: string, items: string[]) {
  const rows = items
    .map(
      (item, i) => `
          <tr>
            <td width="34" valign="top" style="padding:7px 0;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                <tr><td width="22" height="22" align="center" valign="middle" bgcolor="${P.accent}" style="background:${P.accent};border-radius:11px;font-family:${DISPLAY};color:${P.onAccent};font-size:11px;line-height:22px;">${i + 1}</td></tr>
              </table>
            </td>
            <td valign="top" style="padding:9px 0 7px;font-family:${BODY};color:${P.text};font-size:14px;line-height:1.5;">${item}</td>
          </tr>`,
    )
    .join('');
  return panel(
    P,
    label,
    `
        <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">${rows}
        </table>`,
    18,
  );
}

/** Quiet aside marked with an accent rule down its left edge. */
function note(P: EmailPalette, html: string, marginBottom = 26) {
  return `
      <div style="border-left:3px solid ${P.accent};padding-left:16px;margin-bottom:${marginBottom}px;">
        <p style="font-family:${BODY};color:${P.sub};font-size:13px;line-height:1.7;">${html}</p>
      </div>`;
}

/**
 * Louder than note() — a full panel. For the "if this wasn't you" line on the
 * security and verification emails, which is the one part of those messages
 * that must not be skimmed past.
 */
function alertPanel(P: EmailPalette, label: string, html: string, marginBottom = 0) {
  return `
      <div style="background:${P.surface};border-left:3px solid ${P.accent};border-radius:0 16px 16px 0;padding:20px 22px;margin-bottom:${marginBottom}px;">
        <p style="font-family:${DISPLAY};color:${P.accent};font-size:11px;letter-spacing:2.4px;text-transform:uppercase;line-height:1.4;margin-bottom:9px;">${label}</p>
        <p style="font-family:${BODY};color:${P.text};font-size:13px;line-height:1.7;">${html}</p>
      </div>`;
}

/**
 * The call to action. Built on a table cell with a bgcolor attribute rather
 * than a styled <a> alone, so Outlook still paints the fill (it renders the
 * pill as a rectangle, which is the correct thing to degrade to).
 */
function button(P: EmailPalette, href: string, label: string) {
  return `
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">
        <tr><td align="center">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0">
            <tr><td align="center" bgcolor="${P.accent}" style="background:${P.accent};border-radius:100px;">
              <a href="${href}" style="display:inline-block;color:${P.onAccent};font-family:${DISPLAY};font-size:14px;letter-spacing:2px;text-transform:uppercase;text-decoration:none;padding:16px 40px;">${label}</a>
            </td></tr>
          </table>
        </td></tr>
      </table>`;
}

function appHint(P: EmailPalette) {
  return `
      <p style="font-family:${BODY};color:${P.sub};font-size:12px;line-height:1.6;text-align:center;padding-top:20px;">Not working? Open the CERVICED app on your phone.</p>`;
}

/**
 * A first name, or nothing.
 *
 * Deliberately not defaulted to "there": the headlines below read as
 * sentences, and "You're in, there" is worse than "You're in".
 */
function firstNameOf(name: string | undefined): string {
  return (name ?? '').trim().split(/\s+/)[0] ?? '';
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export function clientWelcomeEmail(params: { name: string }) {
  const first = firstNameOf(params.name);
  const P = CLIENT;
  return {
    subject: `Welcome to CERVICED${first ? `, ${first}` : ''} ✨`,
    html: letter(P, {
      preview: 'Your account is ready — find, book and keep the beauty pros worth going back to.',
      content:
        eyebrow(P, 'Welcome to CERVICED') +
        headline(P, `You're in${first ? `, ${esc(first)}` : ''}`) +
        lede(
          P,
          "You're now part of CERVICED — the home of top beauty professionals near you. Hair, nails, lashes, brows, makeup and skin, all bookable in one place.",
        ) +
        checklistPanel(P, 'What you can do', [
          'Discover verified beauty providers',
          'Browse portfolios of real work',
          'Book &amp; manage appointments',
          'Save your favourite providers',
        ]) +
        button(P, 'cerviced://home', 'Open CERVICED') +
        appHint(P),
    }),
  };
}

export function providerWelcomeEmail(params: { name: string; businessName?: string }) {
  const first = firstNameOf(params.name);
  const display = params.businessName || first;
  const P = PROVIDER;
  return {
    subject: `Welcome to CERVICED${display ? `, ${display}` : ''} — your profile is ready 🎉`,
    html: letter(P, {
      preview: 'Your provider account is set up. Four steps and clients can start booking you.',
      content:
        eyebrow(P, 'Welcome to CERVICED') +
        headline(P, `You're live${display ? `, ${esc(display)}` : ''}`) +
        lede(
          P,
          "Your provider account is set up and ready. Clients across the platform can now discover your work — here's how to get the most out of CERVICED from day one.",
        ) +
        stepsPanel(P, 'Get started', [
          'Complete your profile &amp; add your logo',
          'Upload your portfolio work',
          'Add your services &amp; pricing',
          'Set your availability',
        ]) +
        note(
          P,
          'Providers with complete profiles and portfolio photos get significantly more bookings. Take five minutes to set yours up now.',
        ) +
        button(P, 'cerviced://provider/profile', 'Set up my profile') +
        appHint(P),
    }),
  };
}

// The two templates below are for an account that ALREADY exists on CERVICED
// taking on its second hat, so neither may say "welcome to CERVICED" — the
// person has been here for months. clientWelcomeEmail/providerWelcomeEmail
// stay for genuinely new signups; these are what the switch flows send.

export function clientHatAddedEmail(params: { name: string }) {
  const first = firstNameOf(params.name);
  const P = CLIENT;
  return {
    subject: `You're a client now too${first ? `, ${first}` : ''} ✨`,
    html: letter(P, {
      preview: 'Same login, second hat — you can now book other beauty professionals for yourself.',
      content:
        eyebrow(P, 'Both hats, one account') +
        headline(P, "You're a client now too") +
        lede(
          P,
          `${first ? `Hi ${esc(first)} — your` : 'Your'} CERVICED account now wears both hats. You're still a provider, with your business exactly as you left it, and from today you're a client as well: you can book other beauty professionals for yourself, on the same login.`,
        ) +
        checklistPanel(P, "What's new for you", [
          'Discover verified beauty providers',
          'Browse portfolios of real work',
          'Book &amp; manage your own appointments',
          'Save your favourite providers',
        ]) +
        note(
          P,
          'Switch between your two hats any time from your account screen. Your provider profile, services and bookings are untouched, and nothing you do as a client is visible to your own clients.',
        ) +
        button(P, 'cerviced://home', 'Start browsing') +
        appHint(P),
    }),
  };
}

export function providerHatAddedEmail(params: { name: string; businessName?: string }) {
  const first = firstNameOf(params.name);
  const display = params.businessName || first;
  const P = PROVIDER;
  return {
    subject: `You're a provider now too${display ? `, ${display}` : ''} 🎉`,
    html: letter(P, {
      preview: 'Same login, second hat — set up your profile and clients can start booking you.',
      content:
        eyebrow(P, 'Both hats, one account') +
        headline(P, "You're a provider now too") +
        lede(
          P,
          `${first ? `Hi ${esc(first)} — your` : 'Your'} CERVICED account now wears both hats. You're still a client, with your bookings and saved providers exactly as they were, and from today you're a provider as well. Here's what to do next so clients can find and book you.`,
        ) +
        stepsPanel(P, 'Get started', [
          'Complete your profile &amp; add your logo',
          'Upload your portfolio work',
          'Add your services &amp; pricing',
          'Set your availability',
        ]) +
        note(
          P,
          'Switch between your two hats any time from your account screen — your client side carries on exactly as before.',
        ) +
        button(P, 'cerviced://provider/profile', 'Set up my profile') +
        appHint(P),
    }),
  };
}

// ---------------------------------------------------------------------------
// Link-only providers — professionals who take bookings on their own page
// (Fresha, Treatwell, Acuity…) and use CERVICED to be found. They have no
// services, prices or availability here, so the provider emails above, which
// tell them to add exactly those, are wrong for them. Their go-live steps are
// the four in buildLinkOnlyGoLiveSteps (src/features/providers/goLiveStatus.ts);
// keep the wording of LINK_ONLY_GO_LIVE_STEPS in step with it.
// ---------------------------------------------------------------------------

export const LINK_ONLY_GO_LIVE_STEPS = [
  'Add your logo',
  'Write your About',
  'Set your opening hours',
  'Add portfolio photos',
] as const;

/** A new account that signed up to be found and booked through its own link. */
export function linkOnlyWelcomeEmail(params: { name: string; businessName?: string }) {
  const first = firstNameOf(params.name);
  const display = params.businessName || first;
  const P = PROVIDER;
  return {
    subject: `Welcome to CERVICED${display ? `, ${display}` : ''} — four steps to go live`,
    html: letter(P, {
      preview: 'Clients find you here and book on your own page. Four quick steps and your profile goes live.',
      content:
        eyebrow(P, 'Welcome to CERVICED') +
        headline(P, `Welcome${display ? `, ${esc(display)}` : ''}`) +
        lede(
          P,
          "Your account is set up. Clients will find you on CERVICED and tap Book to go straight to your own booking page, so you keep taking bookings exactly where you do now. Finish these four steps and your profile goes live.",
        ) +
        stepsPanel(P, 'Go live in four steps', [...LINK_ONLY_GO_LIVE_STEPS]) +
        note(
          P,
          'Your profile goes live by itself the moment all four are done. Portfolio photos are what clients look at first, so add your best work.',
        ) +
        button(P, 'cerviced://provider/profile', 'Finish my profile') +
        appHint(P),
    }),
  };
}

/** An existing client account adding a link-only provider hat. Leads with
 *  how the two hats work, then what's new on the professional side — not the
 *  welcome's go-live steps again. */
export function linkOnlyHatAddedEmail(params: { name: string; businessName?: string }) {
  const first = firstNameOf(params.name);
  const display = params.businessName || first;
  const P = PROVIDER;
  return {
    subject: `You're a professional on CERVICED now too${display ? `, ${display}` : ''}`,
    html: letter(P, {
      preview: 'Same login, two hats. Here is how they work, and what clients will see.',
      content:
        eyebrow(P, 'Both hats, one account') +
        headline(P, "You're a professional now too") +
        lede(
          P,
          `${first ? `Hi ${esc(first)} — your` : 'Your'} CERVICED account now has two hats on one login: the client side you already use, and a professional profile clients can find.`,
        ) +
        checklistPanel(P, 'How your two hats work', [
          'Switch between them any time from your account screen',
          'Your client side stays private: your bookings and saved providers are never shown to your clients',
          'Clients only ever see your professional profile',
        ]) +
        checklistPanel(P, "What's new for you", [
          'Clients find you by name, category, speciality and area',
          'Book on your profile takes them straight to your own booking page',
          'Clients who save you hear about your announcements',
          'Analytics shows your Book taps, profile views and saves',
        ]) +
        note(
          P,
          'Your profile goes live once it has your logo, an About, your opening hours and at least one portfolio photo.',
        ) +
        button(P, 'cerviced://provider/profile', 'Finish my profile') +
        appHint(P),
    }),
  };
}

/** A link-only pro adding the client hat. The general clientHatAddedEmail
 *  tells them their "services and bookings are untouched", and a link-only
 *  pro has neither here. */
export function linkOnlyClientHatAddedEmail(params: { name: string }) {
  const first = firstNameOf(params.name);
  const P = CLIENT;
  return {
    subject: `You're a client now too${first ? `, ${first}` : ''} ✨`,
    html: letter(P, {
      preview: 'Same login, two hats. Here is how they work, and what you can do as a client.',
      content:
        eyebrow(P, 'Both hats, one account') +
        headline(P, "You're a client now too") +
        lede(
          P,
          `${first ? `Hi ${esc(first)} — your` : 'Your'} CERVICED account now has two hats on one login: your professional profile, exactly as you left it, and a client side for booking beauty professionals for yourself.`,
        ) +
        checklistPanel(P, 'How your two hats work', [
          'Switch between them any time from your account screen',
          'Your client side stays private: nothing you do as a client is shown to your own clients',
          'Your professional profile, portfolio and booking link carry on as before',
        ]) +
        checklistPanel(P, "What's new for you", [
          'Discover beauty professionals near you',
          'Browse portfolios of real work',
          'Book and manage your own appointments',
          'Save your favourite providers',
          'Booked a pro on their own page? Add it to Upcoming so everything stays in one place',
        ]) +
        button(P, 'cerviced://home', 'Start browsing') +
        appHint(P),
    }),
  };
}

/** Sent once, when a link-only profile first goes live. */
export function linkOnlyLiveEmail(params: { name: string; businessName?: string }) {
  const first = firstNameOf(params.name);
  const display = params.businessName || first;
  const P = PROVIDER;
  return {
    subject: `You're live on CERVICED${display ? `, ${display}` : ''} 🎉`,
    html: letter(P, {
      preview: 'Clients can now find you on CERVICED and tap Book to reach your booking page.',
      content:
        eyebrow(P, "You're live") +
        headline(P, `${display ? `${esc(display)} is` : "You're"} live`) +
        lede(
          P,
          'Your profile is now on CERVICED. Clients can find you by name, category, speciality and area, see your portfolio in Explore, and tap Book to go straight to your own booking page.',
        ) +
        checklistPanel(P, 'What happens now', [
          'Clients who book through your link do it on your page, as they always have',
          'Clients who save you hear about your announcements',
          'Your Analytics shows Book taps, profile views and saves',
        ]) +
        note(
          P,
          'Keep your portfolio fresh — new photos also appear in Explore, which is where most clients discover someone new.',
        ) +
        button(P, 'cerviced://provider/profile', 'See my profile') +
        appHint(P),
    }),
  };
}

/** A nudge for a link-only account that signed up but hasn't gone live yet.
 *  `remaining` is the go-live steps still not done, in LINK_ONLY_GO_LIVE_STEPS
 *  wording; the caller works them out from the account. */
export function linkOnlyGoLiveReminderEmail(params: {
  name: string;
  businessName?: string;
  remaining: string[];
}) {
  const first = firstNameOf(params.name);
  const display = params.businessName || first;
  const P = PROVIDER;
  const count = params.remaining.length;
  const left = count === 1 ? 'one step' : `${count} steps`;
  return {
    subject: `You're ${left} from going live on CERVICED`,
    html: letter(P, {
      preview: `Finish ${left} and clients can find you and book on your own page.`,
      content:
        eyebrow(P, 'Almost there') +
        headline(P, `${display ? `${esc(display)}, you're` : "You're"} nearly live`) +
        lede(
          P,
          `Your profile isn't showing to clients yet. Finish ${left} and it goes live by itself, so clients can find you and tap Book to go straight to your booking page.`,
        ) +
        stepsPanel(P, 'Still to do', params.remaining.map(esc)) +
        button(P, 'cerviced://provider/profile', 'Finish my profile') +
        appHint(P),
    }),
  };
}

// Account-level rather than hat-specific — it can reach either hat, so it uses
// the app's base theme (the provider/shared palette) rather than picking one.
export function passwordChangedEmail(params: { name: string }) {
  const first = firstNameOf(params.name);
  const P = PROVIDER;
  return {
    subject: 'Your CERVICED password was changed',
    html: letter(P, {
      preview: "If this wasn't you, contact support straight away.",
      content:
        eyebrow(P, 'Security notice') +
        headline(P, 'Your password was changed') +
        lede(
          P,
          `${first ? `Hi ${esc(first)} — this` : 'This'} confirms the password on your CERVICED account was just changed. You can use your new password to sign in from now on.`,
        ) +
        alertPanel(
          P,
          "Wasn't you?",
          `Someone else may have access to your account. Contact <a href="mailto:${SUPPORT_ADDRESS}" style="color:${P.accent};text-decoration:underline;">${SUPPORT_ADDRESS}</a> right away and we'll secure it. If you made the change yourself, there's nothing else to do.`,
        ),
    }),
  };
}

// ---------------------------------------------------------------------------
// Supabase Auth codes — signup verification and password reset
// ---------------------------------------------------------------------------
// Supabase Auth sends these two, not us, so nothing here runs on our server:
// scripts/build-auth-email-templates.ts renders them to supabase/templates/*.html
// and that HTML is pasted into the dashboard, where Supabase fills in the
// {{ .Token }} and {{ .Email }} placeholders itself.
//
// Deliberately NOT the shared letter() shell. They are a quiet white page with
// the code in six boxes, the same six boxes the app's code screens ask you to
// fill in. Tinted boxes for signup and solid accent for a reset, so the two are
// different at a glance.
//
// Account-level, and the person may not have a hat yet, so they take the
// provider palette like passwordChangedEmail.

/** Supabase's placeholders. Not ours to fill in, and never escaped. */
const AUTH_TOKEN = '{{ .Token }}';
const AUTH_EMAIL = '{{ .Email }}';

/** Matches `otp_expiry = 3600` in supabase/config.toml. Change both together. */
const AUTH_CODE_EXPIRY = 'Expires in 1 hour';

/**
 * One box per digit, cut from the token with Go's `slice`.
 *
 * The length check matters: Supabase has no fallback for a template that fails
 * while rendering, so slicing a shorter token would mean no email at all. Any
 * other length shows the whole code in one piece instead.
 */
function digitBoxes(P: EmailPalette, solid: boolean) {
  const fill = solid ? P.accent : P.surface;
  const ink = solid ? P.onAccent : P.accent;
  const box = (digit: string) =>
    `<td width="15%" height="58" align="center" valign="middle" bgcolor="${fill}" style="background:${fill};border-radius:14px;font-family:${DISPLAY};font-size:24px;line-height:58px;color:${ink};">${digit}</td>`;
  const boxes = [0, 1, 2, 3, 4, 5]
    .map((i) => box(`{{ slice .Token ${i} ${i + 1} }}`))
    .join(`<td width="2%" style="font-size:0;line-height:0;">&nbsp;</td>`);
  return `
      {{ if eq (len .Token) 6 }}
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="table-layout:fixed;margin-top:26px;">
        <tr>${boxes}</tr>
      </table>
      {{ else }}
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-top:26px;">
        <tr>${box(AUTH_TOKEN)}</tr>
      </table>
      {{ end }}`;
}

function authCodeEmail(opts: {
  subject: string;
  preview: string;
  kicker: string;
  title: string;
  /** HTML. */
  instruction: string;
  solidBoxes: boolean;
  ignoreLabel: string;
  ignoreText: string;
  sentBecause: string;
}) {
  const P = PROVIDER;
  return {
    subject: opts.subject,
    html: `<!DOCTYPE html>
<html lang="en" style="color-scheme:light only;">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light only" />
  <meta name="supported-color-schemes" content="light only" />
  <link href="${FONT_LINK}" rel="stylesheet" />
  <style>
    @import url('${FONT_LINK}');
    * { margin: 0; padding: 0; box-sizing: border-box; }
    ${LIGHT_ONLY_CSS}
    body { background-color: ${P.card}; font-family: ${BODY}; }
    a { color: ${P.accent}; }
  </style>
</head>
<body style="background:${P.card};margin:0;padding:0;font-family:${BODY};">${preheader(opts.preview)}
  <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="background:${P.card};">
    <tr><td align="center" style="padding:32px 24px 40px;">
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="max-width:440px;">
        <tr><td>

      <table role="presentation" border="0" cellpadding="0" cellspacing="0">
        <tr>
          <td valign="middle"><img src="${BRAND_MARK}" alt="CERVICED" width="32" height="32" style="display:block;width:32px;height:32px;border-radius:9px;" /></td>
          <td valign="middle" style="padding-left:10px;font-family:${DISPLAY};font-size:14px;letter-spacing:4px;color:${P.accent};">CERVICED</td>
        </tr>
      </table>

      <p style="margin:48px 0 0;font-family:${DISPLAY};font-size:11px;letter-spacing:2.4px;text-transform:uppercase;line-height:1.4;color:${P.sub};">${opts.kicker}</p>
      <h1 style="margin:12px 0 0;font-family:${DISPLAY};font-weight:400;font-size:30px;letter-spacing:0.4px;line-height:1.15;color:${P.text};">${opts.title}</h1>
      <p style="margin:12px 0 0;font-family:${BODY};font-size:15px;font-weight:600;line-height:1.6;color:${P.sub};">${opts.instruction}</p>
${digitBoxes(P, opts.solidBoxes)}

      <p style="margin:14px 0 0;font-family:${BODY};font-size:12px;font-weight:600;line-height:1.6;color:${P.sub};">${AUTH_CODE_EXPIRY}. Don't share it with anyone.</p>

      <div style="height:1px;line-height:1px;font-size:0;background:${P.border};margin:32px 0 22px;">&nbsp;</div>

      <p style="margin:0;font-family:${BODY};font-size:13px;font-weight:600;line-height:1.65;color:${P.sub};"><span style="color:${P.text};font-weight:700;">${opts.ignoreLabel}</span> ${opts.ignoreText}</p>

      <p style="margin:40px 0 0;font-family:${BODY};font-size:12px;font-weight:600;line-height:1.7;color:${P.sub};">Questions? <a href="mailto:${SUPPORT_ADDRESS}" style="color:${P.accent};text-decoration:underline;">${SUPPORT_ADDRESS}</a><br />${opts.sentBecause}<br />&copy; CERVICED &middot; cerviced.co</p>

        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`,
  };
}

export function signupCodeEmail() {
  const P = PROVIDER;
  return authCodeEmail({
    subject: `Your CERVICED verification code: ${AUTH_TOKEN}`,
    preview: `${AUTH_TOKEN} is your CERVICED verification code. ${AUTH_CODE_EXPIRY}.`,
    kicker: 'Last step',
    title: "Here's your code",
    instruction: `Enter it in the CERVICED app to confirm <span style="color:${P.text};font-weight:700;word-break:break-word;">${AUTH_EMAIL}</span>`,
    solidBoxes: false,
    ignoreLabel: "Didn't sign up?",
    ignoreText: "You can ignore this email. This address won't be verified without the code.",
    sentBecause: 'Sent because this address was entered on CERVICED.',
  });
}

export function recoveryCodeEmail() {
  const P = PROVIDER;
  return authCodeEmail({
    subject: `Your CERVICED password reset code: ${AUTH_TOKEN}`,
    preview: `${AUTH_TOKEN} is your CERVICED password reset code. ${AUTH_CODE_EXPIRY}.`,
    kicker: 'Forgot password',
    title: "Here's your reset code",
    instruction: `Enter it in the CERVICED app, then choose a new password for <span style="color:${P.text};font-weight:700;word-break:break-word;">${AUTH_EMAIL}</span>`,
    solidBoxes: true,
    ignoreLabel: "Didn't ask for this?",
    ignoreText: 'You can ignore this email and your password stays exactly as it is.',
    sentBecause: 'Sent because a password reset was requested for this address.',
  });
}

// ---------------------------------------------------------------------------
// Booking confirmation — the receipt letterhead
// ---------------------------------------------------------------------------
// Deliberately NOT the shared letter() shell. The booking confirmation mirrors
// the shareable receipt PDF (src/features/bookings/receipt.ts) so the email and
// the receipt read as the same document: a tinted masthead with the CVD mark,
// the service in caps, the provider in Prata, then the reference and address,
// the itemised services and total, and the payment box. Keep the two in step.
//
// Money wording follows the app's calculateBookingPaymentBreakdown: paid state
// comes from payment_status, never payment_type (a hand-added booking is
// payment_type 'full' with nothing paid), and the payment box is two figures:
// Paid (what left the card, platform fee included) and Due at Appointment.

/** The CVD mark alone, transparent, in client plum. */
const BRAND_MARK_PLUM = `${BRAND_ASSETS}/cerviced-mark-plum.png`;

const PRATA = "'Prata', Didot, Georgia, serif";

const gbp = (amount: number) => `£${Math.max(0, amount).toFixed(2)}`;

export interface BookingConfirmationParams {
  providerName: string;
  service: string;
  date: string;
  time: string;
  location: string;
  reference: string;
  basePrice: number;
  /** £ a promo code took off. basePrice is already after it; the email lists
   *  the service at its full price and the discount as its own line. */
  promoDiscount?: number;
  addOns: Array<{ name: string; price: number }>;
  serviceCharge: number;
  depositAmount: number;
  amountPaid: number;
  paymentType: string;
  paymentStatus: string;
  /** The booking is still a request: the provider reviews every booking (or
   *  it's out of hours) and hasn't accepted it yet (bookings.status 'pending').
   *  The email then says "Request sent", not "Booking confirmed", and the
   *  client gets the confirmed email once it's accepted. */
  isRequest?: boolean;
  /** The request is for a time outside the provider's usual rules (an
   *  emergency request), not because they review every booking. */
  isOutOfHours?: boolean;
  /** Where this email is going, for the "Sign in with …" line. */
  clientEmail?: string;
  /** The booking's private www.cerviced.co/booking link (_shared/manageLink.ts),
   *  or null when the link secret isn't set. */
  manageUrl?: string | null;
}

/** What the CERVICED app gives a client, listed under every booking email the
 *  way the website's Booked screen lists them. Keep in step with APP_BENEFITS
 *  in src/web/WebPaymentStep.tsx (the edge functions can't import src/). */
export const BOOKING_EMAIL_APP_BENEFITS = [
  'Ask Becca, your beauty assistant, anything',
  'Save your Beauty Profile so every provider knows your preferences',
  'Get Maintenance reminders when you’re due to rebook',
  'Be the first to know when your provider releases new slots',
  'Find inspiration and new providers on Explore',
] as const;

export function bookingConfirmationEmail(params: BookingConfirmationParams) {
  const P = CLIENT;
  const tint = P.bg;
  const hair = '#EEE7EC'; // rgba(74,35,64,0.08) flattened onto white
  const pillFill = '#EDE5EB'; // rgba(74,35,64,0.10) flattened onto the tint
  const second = '#4A6B8F'; // clientLightTheme.secondaryText

  const addOnsTotal = params.addOns.reduce((sum, a) => sum + (Number(a.price) || 0), 0);
  const total = params.basePrice + addOnsTotal + params.serviceCharge;
  const isDeposit = params.paymentType === 'deposit';
  // The database value (bookings.payment_status), not the app's
  // PaymentStatus.PAID_IN_FULL ('paid_in_full'), which only exists after mapping.
  // An accepted request's hold is taken a moment after the status changes
  // (settle_request_holds_async), so the confirmed email can be built while
  // the payment still reads 'authorised'. Taking it is what accepting does.
  const paymentStatus = !params.isRequest && params.paymentStatus === 'authorised'
    ? (isDeposit ? 'deposit_paid' : 'fully_paid')
    : params.paymentStatus;
  const isPaidInFull = paymentStatus === 'fully_paid';
  // A request's card is approved and held, not taken ('authorised'), until
  // the provider accepts it. A free request (a patch test) holds nothing.
  const isHeld = Boolean(params.isRequest) && params.paymentStatus === 'authorised' && params.amountPaid > 0;
  const isUnpaid = !isPaidInFull && paymentStatus !== 'deposit_paid';
  // Paid is what left the card, platform fee included; Due at Appointment is the rest.
  // Same two figures as the in-app receipt (calculateBookingPaymentBreakdown).
  const paidAmount = isUnpaid ? 0 : params.amountPaid;
  const heldAmount = isHeld ? params.amountPaid : 0;
  const remaining = Math.max(0, total - paidAmount - heldAmount);

  const state = isHeld
    ? 'Held, not taken'
    : isUnpaid ? 'Awaiting payment' : isDeposit ? 'Deposit paid' : 'Paid in full';

  const label = (text: string, colour = P.sub) =>
    `<span style="font-family:${DISPLAY};font-size:10px;letter-spacing:2.4px;text-transform:uppercase;color:${colour};">${text}</span>`;

  const line = (name: string, amount: number, muted: boolean, minus = false) => `
              <tr>
                <td style="font-family:${BODY};font-size:15px;font-weight:${muted ? 600 : 700};color:${muted ? P.sub : P.text};padding:8px 0;">${esc(name)}</td>
                <td align="right" style="font-family:${BODY};font-size:15px;font-weight:700;color:${muted ? P.sub : P.text};padding:8px 0;white-space:nowrap;">${minus ? '−' : ''}${gbp(amount)}</td>
              </tr>`;

  const payRow = (name: string, amount: number, strong: boolean) => `
              <tr>
                <td style="font-family:${BODY};font-size:14.5px;font-weight:${strong ? 700 : 600};color:${strong ? P.text : P.sub};padding-top:9px;">${name}</td>
                <td align="right" style="font-family:${BODY};font-size:14.5px;font-weight:700;color:${strong ? P.accent : P.text};padding-top:9px;white-space:nowrap;">${gbp(amount)}</td>
              </tr>`;

  const promoDiscount = Math.max(0, params.promoDiscount ?? 0);
  const lines =
    line(params.service, params.basePrice + promoDiscount, false) +
    params.addOns.map(a => line(`+ ${a.name}`, Number(a.price) || 0, true)).join('') +
    (promoDiscount > 0 ? line('Promo discount', promoDiscount, true, true) : '') +
    (params.serviceCharge > 0 ? line('Cerviced platform fee', params.serviceCharge, true) : '');

  // The deposit, once paid, listed under Total with the payment — same as the
  // in-app receipt (calculateBookingPaymentBreakdown's depositPaid). It's part
  // of the price, so it never goes in the lines above Total.
  const depositPaid = isDeposit && !isUnpaid ? params.depositAmount : 0;

  const payRows = isHeld
    ? payRow('Held on your card', heldAmount, remaining <= 0) +
      (remaining > 0 ? payRow('Due at Appointment', remaining, true) : '')
    : (depositPaid > 0 ? payRow('Deposit paid', depositPaid, false) : '') +
      payRow(depositPaid > 0 ? 'Paid (incl. fee)' : 'Paid', paidAmount, remaining <= 0) +
      payRow('Due at Appointment', remaining, remaining > 0);

  const e = {
    providerName: esc(params.providerName),
    service: esc(params.service),
    date: esc(params.date),
    time: esc(params.time),
    location: esc(params.location),
    reference: esc(params.reference),
  };

  // The same words as the website's "Request sent" screen.
  const requestNote = params.isRequest
    ? (params.isOutOfHours
        ? `${e.providerName} will accept or decline your out-of-hours request.`
        : `${e.providerName} reviews every booking and will accept or decline it.`) +
      (isHeld ? ` ${gbp(heldAmount)} is held on your card, not taken. You’re only charged if it’s accepted.` : '') +
      ' We’ll email you again when it’s accepted.'
    : '';

  const para = (text: string) =>
    `<p style="font-family:${BODY};font-size:14px;font-weight:600;color:${P.sub};line-height:1.6;padding-top:6px;">${text}</p>`;

  const benefitRows = BOOKING_EMAIL_APP_BENEFITS.map(benefit => `
                  <tr>
                    <td valign="top" width="20" style="font-family:${BODY};font-size:14px;font-weight:700;color:${P.accent};padding-top:7px;">&#10003;</td>
                    <td style="font-family:${BODY};font-size:14px;font-weight:600;color:${P.text};line-height:1.5;padding-top:7px;">${esc(benefit)}</td>
                  </tr>`).join('');

  const signIn = params.clientEmail ? `Sign in with ${esc(params.clientEmail)}` : 'Sign in';
  const manage = params.manageUrl ? esc(params.manageUrl) : '';

  const html = `<!DOCTYPE html>
<html lang="en" style="color-scheme:light only;">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light only" />
  <meta name="supported-color-schemes" content="light only" />
  <link href="${FONT_LINK}" rel="stylesheet" />
  <style>
    @import url('${FONT_LINK}');
    * { margin: 0; padding: 0; box-sizing: border-box; }
    ${LIGHT_ONLY_CSS}
    body { background-color: ${P.surface}; font-family: ${BODY}; }
    a { color: ${P.accent}; }
  </style>
</head>
<body style="background:${P.surface};margin:0;padding:0;font-family:${BODY};">${preheader(`${e.date} at ${e.time} · ${e.reference}`)}
  <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="background:${P.surface};">
    <tr><td align="center" style="padding:28px 12px 40px;">
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="max-width:600px;background:${P.card};border-radius:16px;">

        <!-- Masthead: the receipt's tinted panel -->
        <tr><td align="center" bgcolor="${tint}" style="background:${tint};border-radius:16px 16px 0 0;padding:42px 26px 32px;border-bottom:4px solid ${P.accent};">
          <img src="${BRAND_MARK_PLUM}" alt="CERVICED" width="96" height="48" style="display:block;width:96px;height:48px;margin:0 auto;border:0;" />
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" style="margin:12px auto 0;">
            <tr><td bgcolor="${pillFill}" style="background:${pillFill};border-radius:100px;padding:5px 14px;">${label(params.isRequest ? 'Request sent' : 'Booking confirmed', P.accent)}</td></tr>
          </table>
          <h1 style="font-family:${DISPLAY};font-weight:400;font-size:27px;line-height:1.15;letter-spacing:0.5px;text-transform:uppercase;color:${P.text};padding-top:26px;">${e.service}</h1>
          <p style="font-family:${BODY};font-size:15px;font-weight:700;color:${P.sub};padding-top:10px;">with <span style="font-family:${PRATA};font-weight:400;font-size:19px;color:${P.text};">${e.providerName}</span></p>
          <p style="font-family:${BODY};font-size:15px;font-weight:700;color:${P.sub};padding-top:2px;">${e.date} &middot; ${e.time}</p>
        </td></tr>
        <tr><td style="font-size:0;line-height:0;">
          <table role="presentation" width="36%" align="right" border="0" cellpadding="0" cellspacing="0"><tr><td bgcolor="${second}" style="background:${second};height:4px;font-size:0;line-height:0;">&nbsp;</td></tr></table>
        </td></tr>

        <tr><td align="center" style="padding:30px 24px 40px;">
          <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="max-width:470px;">
${requestNote ? `
            <!-- A request isn't a booking yet -->
            <tr><td align="center" style="padding-bottom:22px;">
              <p style="font-family:${BODY};font-size:15px;font-weight:700;color:${P.text};line-height:1.6;">${requestNote}</p>
            </td></tr>
` : ''}
            <!-- Reference and address -->
            <tr><td style="border-bottom:1px solid ${hair};padding-bottom:16px;">
              <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">
                <tr>
                  <td width="38%" align="center" valign="top" style="padding:0 10px;">${label('Reference')}
                    <p style="font-family:${BODY};font-size:14px;font-weight:700;color:${P.text};padding-top:4px;">${e.reference}</p></td>
                  <td width="62%" align="center" valign="top" style="padding:0 10px;border-left:1px solid ${hair};">${label('Where')}
                    <p style="font-family:${BODY};font-size:14px;font-weight:700;color:${P.text};padding-top:4px;">${e.location}</p></td>
                </tr>
              </table>
            </td></tr>

            <!-- Services and total -->
            <tr><td style="padding-top:26px;">
              ${label('Services', P.accent)}
              <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-top:4px;">${lines}
                <tr><td colspan="2" style="border-top:1px solid ${hair};font-size:0;line-height:0;padding-top:6px;">&nbsp;</td></tr>
                <tr>
                  <td style="padding-top:6px;">${label('Total')}</td>
                  <td align="right" style="font-family:${DISPLAY};font-size:28px;line-height:1;color:${P.accent};padding-top:6px;white-space:nowrap;">${gbp(total)}</td>
                </tr>
              </table>
            </td></tr>

            <!-- Payment -->
            <tr><td style="padding-top:24px;">
              <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" bgcolor="${tint}" style="background:${tint};border-radius:14px;">
                <tr><td style="padding:16px 20px 18px;">
                  <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="border-bottom:1px solid ${hair};padding-bottom:10px;">${label('Payment')}</td>
                      <td align="right" style="border-bottom:1px solid ${hair};padding-bottom:10px;white-space:nowrap;">${label(`&#9679;&nbsp;${state}`, P.accent)}</td>
                    </tr>${payRows}
                  </table>
                </td></tr>
              </table>
            </td></tr>

${manage ? `
            <!-- One action: the booking on the website -->
            <tr><td align="center" style="padding-top:30px;">
              <table role="presentation" border="0" cellpadding="0" cellspacing="0">
                <tr><td align="center" bgcolor="${P.accent}" style="background:${P.accent};border-radius:14px;">
                  <a href="${manage}" style="display:inline-block;color:${P.onAccent};font-family:${DISPLAY};font-size:14px;letter-spacing:1.6px;text-transform:uppercase;text-decoration:none;padding:15px 64px;">Manage booking</a>
                </td></tr>
              </table>
            </td></tr>
` : ''}
            <!-- The app: the same box as the website's Booked screen -->
            <tr><td style="padding-top:30px;">
              <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="border:1px solid ${hair};border-radius:14px;">
                <tr><td style="padding:18px 20px 20px;">
                  <p style="font-family:${BODY};font-size:15px;font-weight:700;color:${P.text};">The CERVICED app is coming soon</p>
                  ${para(`We’ll email you when it’s ready. ${signIn} to see this booking, reschedule or cancel it, and message ${e.providerName}. ${untilAppLine(P, !!manage)}`)}
                  <p style="font-family:${BODY};font-size:15px;font-weight:700;color:${P.text};padding-top:16px;">What you’ll get in the app</p>
                  <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">${benefitRows}
                  </table>
                </td></tr>
              </table>
            </td></tr>

          </table>
        </td></tr>

        <!-- Footer -->
        <tr><td align="center" style="padding:0 24px 34px;">
          <p style="font-family:${DISPLAY};font-size:16px;letter-spacing:6px;color:${P.accent};">CERVICED</p>
          <p style="font-family:${BODY};font-size:11.5px;font-weight:600;color:${P.sub};line-height:1.7;padding-top:8px;">Questions? <a href="mailto:${SUPPORT_ADDRESS}" style="color:${P.accent};">${SUPPORT_ADDRESS}</a></p>
          <p style="font-family:${BODY};font-size:11.5px;font-weight:600;color:${P.sub};line-height:1.7;">You're receiving this because you have a CERVICED account.</p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`;

  return {
    // Plain text — the template escapes only what lands in HTML.
    subject: `${params.isRequest ? 'Request sent' : 'Booking confirmed'} — ${params.service} with ${params.providerName}`,
    html,
  };
}

/**
 * A client asked for a refund — to the provider, who is the one who can
 * issue it. Carries the client's picked reason but NOT their free-text note:
 * that can hold anything (health details included), so it stays behind the
 * app's sign-in rather than sitting in an inbox.
 */
// ---------------------------------------------------------------------------
// A request that ended without being accepted
// ---------------------------------------------------------------------------
// The provider declined it, or didn't answer in time, which is treated the
// same: declined (the app labels both "Declined" too). The app tells the
// client with a notification; a client who booked on the website has only
// email, and was told "Request sent … we'll email you again".

export function requestNotAcceptedEmail(params: {
  providerName: string;
  service: string;
  date: string;
  time: string;
  /** What became of the money: held and now released, taken and being
   *  refunded (requests from before card holds), or nothing was taken. */
  money: { kind: 'released' | 'refunded' | 'none'; amount: number };
}) {
  const P = CLIENT;
  const e = {
    providerName: esc(params.providerName),
    service: esc(params.service),
    date: esc(params.date),
    time: esc(params.time),
  };
  const amount = gbp(params.money.amount);
  const moneyLine =
    params.money.kind === 'released' && params.money.amount > 0
      ? `The ${amount} held on your card has been released. Nothing was taken. Your bank may still show the hold for a few days until it drops off.`
      : params.money.kind === 'refunded' && params.money.amount > 0
        ? `Your ${amount} is being refunded in full. It can take 5–10 working days to show on your statement.`
        : '';
  return {
    // Plain text, like every subject here.
    subject: `Request declined — ${params.service} with ${params.providerName}`,
    html: letter(P, {
      preview: `${e.providerName} couldn’t accept your request.`,
      content:
        eyebrow(P, 'Request declined') +
        headline(P, 'Your request wasn’t accepted') +
        lede(P, `${e.providerName} couldn’t accept your request for ${e.service} on ${e.date} at ${e.time}.`) +
        (moneyLine ? note(P, moneyLine) : '') +
        lede(P, `You can book another time with ${e.providerName} on their CERVICED page. The CERVICED app, where you can find other providers too, is coming soon.`),
    }),
  };
}

// ---------------------------------------------------------------------------
// Before the appointment: the address, then the reminder
// ---------------------------------------------------------------------------
// The app tells a client both with a notification. A client who booked on the
// website, or turned notifications off, would otherwise never hear them, so
// every client gets them by email too (user decision 2026-11-23). Sent by
// send-booking-update-email when the notification row is written, so the
// email follows exactly the same rules as the notification.

/** A details row in the panel: a caps label over a bold value. */
function detailRow(P: EmailPalette, label: string, valueHtml: string, first = false) {
  return `
        <p style="font-family:${DISPLAY};color:${P.sub};font-size:10px;letter-spacing:2.2px;text-transform:uppercase;line-height:1.4;padding-top:${first ? 0 : 14}px;">${label}</p>
        <p style="font-family:${BODY};color:${P.text};font-size:15px;font-weight:700;line-height:1.55;padding-top:3px;">${valueHtml}</p>`;
}

/** Google's universal Maps link: opens the Maps app on a phone that has it,
 *  the website anywhere else. */
export function mapsUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

/** Until the app is out: what a client does to change or cancel. With the
 *  private link, Manage booking cancels on the website; moving a booking is
 *  still by email until rescheduling comes to the website. */
function untilAppLine(P: EmailPalette, hasManageLink: boolean): string {
  const support = `<a href="mailto:${SUPPORT_ADDRESS}" style="color:${P.accent};text-decoration:underline;">${SUPPORT_ADDRESS}</a>`;
  return hasManageLink
    ? `Until then, use Manage booking to see or cancel it. To move it to another time, email ${support}.`
    : `Until then, to change or cancel, email ${support}.`;
}

function manageInAppLine(P: EmailPalette, providerName: string, manageUrl?: string | null) {
  const line = `
      <p style="font-family:${BODY};color:${P.sub};font-size:13px;line-height:1.7;text-align:center;padding-top:24px;">The CERVICED app is coming soon. You’ll see this booking, reschedule or cancel it, and message ${providerName} there. ${untilAppLine(P, !!manageUrl)}</p>`;
  return manageUrl ? button(P, esc(manageUrl), 'Manage booking') + line : line;
}

export function addressSharedEmail(params: {
  providerName: string;
  service: string;
  date: string;
  time: string;
  address: string;
  directions?: string | null;
  /** More than one service in the same group booking: the address covers them all. */
  groupCount?: number;
  /** The booking's private www.cerviced.co/booking link, when there is one. */
  manageUrl?: string | null;
}) {
  const P = CLIENT;
  const e = {
    providerName: esc(params.providerName),
    service: esc(params.service),
    date: esc(params.date),
    time: esc(params.time),
    address: esc(params.address),
    directions: esc(params.directions?.trim() ?? ''),
  };
  const group = (params.groupCount ?? 1) > 1;
  return {
    subject: `The address for your ${params.service} with ${params.providerName}`,
    html: letter(P, {
      preview: `Where to go on ${e.date}: ${e.address}`,
      content:
        eyebrow(P, 'Address shared') +
        headline(P, 'Here’s where to go') +
        lede(
          P,
          group
            ? `${e.providerName} has shared the address for your ${params.groupCount} services, starting with ${e.service} on ${e.date} at ${e.time}.`
            : `${e.providerName} has shared the address for your ${e.service} on ${e.date} at ${e.time}.`,
        ) +
        panel(P, 'Where', detailRow(P, 'Address', e.address, true) + (e.directions ? detailRow(P, 'Directions', e.directions) : '')) +
        button(P, esc(mapsUrl(params.address)), 'Open in Maps') +
        manageInAppLine(P, e.providerName, params.manageUrl),
    }),
  };
}

// ---------------------------------------------------------------------------
// What else happens to a booking: cancelled, a fee, a refund, an Info Pack
// ---------------------------------------------------------------------------
// The app tells the client each of these with a notification. A client who
// booked on the website has only email (user decision 2026-11-30). Every
// figure and word here comes from the booking's own records, read by
// send-booking-update-email, never from the notification row: clients and
// providers can write notification rows, and an email can't be unsent.

/** Provider-written plain text (an Info Pack), escaped, line breaks kept. */
function plainTextHtml(text: string): string {
  return esc(text.trim()).replace(/\r\n?/g, '\n').replace(/\n/g, '<br />');
}

export function bookingCancelledEmail(params: {
  providerName: string;
  service: string;
  date: string;
  time: string;
  /** More than one service in the same group booking, all cancelled together. */
  groupCount?: number;
}) {
  const P = CLIENT;
  const e = {
    providerName: esc(params.providerName),
    service: esc(params.service),
    date: esc(params.date),
    time: esc(params.time),
  };
  const group = (params.groupCount ?? 1) > 1;
  return {
    subject: `Cancelled: your ${params.service} with ${params.providerName}`,
    html: letter(P, {
      preview: `Your booking on ${e.date} has been cancelled.`,
      content:
        eyebrow(P, 'Booking cancelled') +
        headline(P, 'Your booking was cancelled') +
        lede(
          P,
          group
            ? `Your ${params.groupCount} services with ${e.providerName}, starting with ${e.service} on ${e.date} at ${e.time}, have been cancelled.`
            : `Your ${e.service} with ${e.providerName} on ${e.date} at ${e.time} has been cancelled.`,
        ) +
        note(P, 'Any refund you’re due goes back to the card you paid with, and we’ll email you when it’s on its way.') +
        lede(P, `You can book another time with ${e.providerName} on their CERVICED page.`),
    }),
  };
}

export function feeChargedEmail(params: {
  providerName: string;
  service: string;
  date: string;
  /** "late cancellation fee", "no-show fee" or "late arrival fee". */
  feeLabel: string;
  amount: number;
  reference: string;
}) {
  const P = CLIENT;
  const e = {
    providerName: esc(params.providerName),
    service: esc(params.service),
    date: esc(params.date),
    feeLabel: esc(params.feeLabel),
    reference: esc(params.reference),
  };
  const amount = gbp(params.amount);
  return {
    subject: `${amount} ${params.feeLabel} from ${params.providerName}`,
    html: letter(P, {
      preview: `${e.providerName} charged the ${e.feeLabel} you agreed to when booking.`,
      content:
        eyebrow(P, 'Fee charged') +
        headline(P, `${amount} ${e.feeLabel}`) +
        lede(P, `${e.providerName} charged the ${e.feeLabel} you agreed to when you booked your ${e.service} on ${e.date}. It was taken from the card you paid with.`) +
        panel(P, 'Details', detailRow(P, 'Amount', amount, true) + detailRow(P, 'Reference', e.reference)) +
        note(P, `If you think it’s wrong, you can dispute it within 7 days. Until the CERVICED app is available, email <a href="mailto:${SUPPORT_ADDRESS}" style="color:${P.accent};text-decoration:underline;">${SUPPORT_ADDRESS}</a> with your reference.`),
    }),
  };
}

export function refundEmail(params: {
  providerName: string;
  service: string;
  date: string;
  amount: number;
}) {
  const P = CLIENT;
  const e = {
    providerName: esc(params.providerName),
    service: esc(params.service),
    date: esc(params.date),
  };
  const amount = gbp(params.amount);
  return {
    subject: `Your ${amount} refund is on its way`,
    html: letter(P, {
      preview: `${amount} is going back to the card you paid with.`,
      content:
        eyebrow(P, 'Refund') +
        headline(P, 'Your refund is on its way') +
        lede(P, `${amount} for your ${e.service} with ${e.providerName} on ${e.date} is going back to the card you paid with.`) +
        note(P, 'It can take 5–10 working days to show on your statement.'),
    }),
  };
}

export function infoPackEmail(params: {
  providerName: string;
  service: string;
  date: string;
  time: string;
  title: string;
  content: string;
  /** The booking's private www.cerviced.co/booking link, when there is one. */
  manageUrl?: string | null;
}) {
  const P = CLIENT;
  const e = {
    providerName: esc(params.providerName),
    service: esc(params.service),
    date: esc(params.date),
    time: esc(params.time),
    title: esc(params.title.trim() || 'Info Pack'),
  };
  return {
    subject: `${params.title.trim() || 'Info Pack'} from ${params.providerName}`,
    html: letter(P, {
      preview: `For your ${e.service} on ${e.date}.`,
      content:
        eyebrow(P, 'Info Pack') +
        headline(P, e.title) +
        lede(P, `${e.providerName} sent you this for your ${e.service} on ${e.date} at ${e.time}.`) +
        panel(P, 'From ' + e.providerName, `
        <p style="font-family:${BODY};color:${P.text};font-size:14px;line-height:1.7;">${plainTextHtml(params.content)}</p>`) +
        manageInAppLine(P, e.providerName, params.manageUrl),
    }),
  };
}

export function appointmentReminderEmail(params: {
  providerName: string;
  service: string;
  date: string;
  time: string;
  /** How far ahead this reminder is, in days. Only the day-before one is
   *  emailed today (see reminderEmailTiming.ts). */
  daysAhead: 1 | 2;
  /** Where to go once it's shared; a mobile provider comes to the client. */
  where:
    | { kind: 'venue'; address: string }
    | { kind: 'mobile'; address: string | null }
    | { kind: 'not_yet' };
  /** What's left to pay at the appointment, if anything. */
  dueAtAppointment: number;
  /** The provider's own instructions for this booking, if they wrote any. */
  instructions?: string | null;
  /** The booking's private www.cerviced.co/booking link, when there is one. */
  manageUrl?: string | null;
}) {
  const P = CLIENT;
  const e = {
    providerName: esc(params.providerName),
    service: esc(params.service),
    date: esc(params.date),
    time: esc(params.time),
  };
  const when = params.daysAhead === 1 ? 'tomorrow' : `in ${params.daysAhead} days`;
  const whenTitle = params.daysAhead === 1 ? 'Tomorrow' : `In ${params.daysAhead} days`;
  const where = params.where;
  const whereHtml =
    where.kind === 'venue' ? esc(where.address)
      : where.kind === 'mobile'
        ? (where.address ? `${e.providerName} comes to you at ${esc(where.address)}` : `${e.providerName} comes to you`)
        : 'Shared before your appointment';
  const instructions = params.instructions?.trim().replace(/\s+/g, ' ');
  return {
    subject: `${whenTitle}: ${params.service} with ${params.providerName} at ${params.time}`,
    html: letter(P, {
      preview: `${e.service} with ${e.providerName} ${when} at ${e.time}.`,
      content:
        eyebrow(P, 'Appointment reminder') +
        headline(P, `Your appointment is ${when}`) +
        lede(P, `${e.service} with ${e.providerName} on ${e.date} at ${e.time}.`) +
        panel(
          P,
          'Your booking',
          detailRow(P, 'When', `${e.date} &middot; ${e.time}`, true) +
            detailRow(P, 'Where', whereHtml) +
            (params.dueAtAppointment > 0 ? detailRow(P, 'Due at appointment', gbp(params.dueAtAppointment)) : ''),
        ) +
        note(P, instructions ? esc(instructions) : `Please read ${e.providerName}’s policies before your appointment.`) +
        (where.kind === 'venue' ? button(P, esc(mapsUrl(where.address)), 'Open in Maps') : '') +
        manageInAppLine(P, e.providerName, params.manageUrl),
    }),
  };
}

export function refundRequestedProviderEmail(params: {
  clientName: string;
  service: string;
  date: string;
  time: string;
  reason: string;
  /** The provider's payout for the booking while it's held, in pence. */
  heldPence?: number | null;
}) {
  const P = PROVIDER;
  const held = params.heldPence && params.heldPence > 0 ? `£${(params.heldPence / 100).toFixed(2)}` : null;
  const e = {
    clientName: esc(params.clientName),
    service: esc(params.service),
    date: esc(params.date),
    time: esc(params.time),
    reason: esc(params.reason),
  };
  const detail = (label: string, value: string, first = false) => `
          <tr><td style="padding:${first ? '0' : '13px'} 0 0;${first ? '' : `border-top:1px solid ${P.border};`}">
            <div style="font-family:${DISPLAY};color:${P.sub};font-size:10px;letter-spacing:2px;text-transform:uppercase;line-height:1.4;">${label}</div>
            <div style="font-family:${BODY};color:${P.text};font-size:15px;line-height:1.6;padding:5px 0 13px;">${value}</div>
          </td></tr>`;
  return {
    subject: `Refund requested — ${params.service} with ${params.clientName}`,
    html: letter(P, {
      preview: `${e.clientName} has asked for a refund on ${e.service} (${e.date}).`,
      content:
        eyebrow(P, 'Refund requested') +
        headline(P, `${e.clientName} has asked for a refund`) +
        lede(
          P,
          'Open the booking in the CERVICED app to read their note, then either refund it or pass it to Cerviced to review. If you don\'t reply within 3 days, it goes to Cerviced to review.',
        ) +
        panel(
          P,
          'The booking',
          `
        <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">${detail('Reason', e.reason, true)}${detail('Service', e.service)}${detail('When', `${e.date} &middot; ${e.time}`)}
        </table>`,
          8,
        ) +
        note(
          P,
          "Nothing has been refunded yet. If you pass it to Cerviced, tell us why and we'll review it against your policy." +
            (held ? ` Your ${held} for this booking is on hold until it's settled.` : ''),
        ) +
        button(P, 'cerviced://home', 'Open CERVICED') +
        appHint(P),
    }),
  };
}

// ---------------------------------------------------------------------------
// Support report — the one email that goes to US
// ---------------------------------------------------------------------------
// Everything else here is addressed to a user; this is the in-app "Report a
// Problem" form landing in the support inbox. It used to be built inline in
// send-support-request on the retired orchid brand (#a342c3) — the last
// surface still carrying it — with the reporter's words in the same weight as
// the metadata above them.
//
// It lives here now so it is part of the same system, and it is laid out for
// the job it actually does: the report reads first and largest, the metadata
// sits under it as reference, and the ticket ref is findable at a glance.
//
export function supportRequestEmail(params: {
  ticketRef: string;
  category: string;
  reporter: string;
  description: string;
  rows: Array<[string, string]>;
  /** Where it was filed. Defaults to the app's Report a Problem. */
  source?: 'app' | 'website';
}) {
  const P = PROVIDER;
  const meta = params.rows
    .map(
      ([label, value]) => `
          <tr>
            <td valign="top" style="padding:7px 14px 7px 0;font-family:${DISPLAY};color:${P.sub};font-size:10px;letter-spacing:1.6px;text-transform:uppercase;line-height:1.6;white-space:nowrap;">${esc(label)}</td>
            <td valign="top" style="padding:7px 0;font-family:${BODY};color:${P.text};font-size:13px;line-height:1.6;word-break:break-word;">${esc(value)}</td>
          </tr>`,
    )
    .join('');
  return {
    subject: `${params.ticketRef} [${params.category}] ${params.reporter}`,
    html: letter(P, {
      audience: 'internal',
      footnote: params.source === 'website'
        ? 'Sent from the contact form on cerviced.co. Reply to reach the sender.'
        : undefined,
      preview: `${esc(params.category)} — ${esc(params.reporter)}`,
      content:
        eyebrow(P, `${esc(params.ticketRef)} &middot; ${esc(params.category)}`) +
        headline(P, esc(params.reporter)) +
        `
      <div style="border-left:3px solid ${P.accent};padding:2px 0 2px 16px;margin-bottom:26px;">
        <p style="font-family:${BODY};color:${P.text};font-size:15px;line-height:1.75;white-space:pre-wrap;">${esc(params.description)}</p>
      </div>` +
        panel(
          P,
          'Report details',
          `
        <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">${meta}
        </table>`,
          18,
        ),
    }),
  };
}

/**
 * One website waitlist sign-up, to the support inbox (send-waitlist-signup-email).
 * Reply goes to the person who joined.
 */
export function waitlistSignupEmail(params: {
  role: 'provider' | 'client';
  email: string;
  postcodeArea: string;
  businessName?: string | null;
  services?: string | null;
  currentTool?: string | null;
  booksMost?: string | null;
  joinedAt: string;
}) {
  const P = PROVIDER;
  const who = params.role === 'provider' ? 'provider' : 'client';
  const rows: Array<[string, string]> = [
    ['Joined as', params.role === 'provider' ? 'A provider' : 'A client'],
    ['Email', params.email],
    ['Postcode area', params.postcodeArea],
  ];
  if (params.businessName) rows.push(['Business', params.businessName]);
  if (params.services) rows.push(['Services', params.services]);
  if (params.currentTool) rows.push(['Books with now', params.currentTool]);
  if (params.booksMost) rows.push(['Books most', params.booksMost]);
  rows.push(['Joined', params.joinedAt]);
  const meta = rows
    .map(
      ([label, value]) => `
          <tr>
            <td valign="top" style="padding:7px 14px 7px 0;font-family:${DISPLAY};color:${P.sub};font-size:10px;letter-spacing:1.6px;text-transform:uppercase;line-height:1.6;white-space:nowrap;">${esc(label)}</td>
            <td valign="top" style="padding:7px 0;font-family:${BODY};color:${P.text};font-size:13px;line-height:1.6;word-break:break-word;">${esc(value)}</td>
          </tr>`,
    )
    .join('');
  const name = params.role === 'provider' && params.businessName ? params.businessName : params.email;
  return {
    subject: `Waitlist: new ${who} in ${params.postcodeArea} — ${name}`,
    html: letter(P, {
      audience: 'internal',
      footnote: 'Sent when someone joins the waitlist on cerviced.co. Reply to reach them.',
      preview: `New ${who} on the waitlist in ${esc(params.postcodeArea)}`,
      content:
        eyebrow(P, `Waitlist &middot; ${who}`) +
        headline(P, esc(name)) +
        panel(
          P,
          'Sign-up',
          `
        <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">${meta}
        </table>`,
          18,
        ),
    }),
  };
}

// ---------------------------------------------------------------------------
// Money alerts — also to US
// ---------------------------------------------------------------------------
// A payment to a provider that failed (sent the moment it happens), and the
// daily summary of everything waiting on a person. Same internal shell as the
// support report; neither is ever addressed to a user.

function internalRows(P: EmailPalette, rows: Array<[string, string]>) {
  return rows
    .map(
      ([label, value]) => `
          <tr>
            <td valign="top" style="padding:7px 14px 7px 0;font-family:${DISPLAY};color:${P.sub};font-size:10px;letter-spacing:1.6px;text-transform:uppercase;line-height:1.6;white-space:nowrap;">${esc(label)}</td>
            <td valign="top" style="padding:7px 0;font-family:${BODY};color:${P.text};font-size:13px;line-height:1.6;word-break:break-word;">${esc(value)}</td>
          </tr>`,
    )
    .join('');
}

export function payoutFailedSupportEmail(params: {
  /** 'transfer': our transfer to the provider's Stripe account. 'bank': their
   *  Stripe balance to their own bank. */
  kind: 'transfer' | 'bank';
  provider: string;
  amount: string;
  booking: string | null;
  why: string;
  /** Tries so far, e.g. "2 of 4". Null for a bank payout (Stripe retries those). */
  tries: string | null;
  nextStep: string;
}) {
  const P = PROVIDER;
  const title = params.kind === 'bank' ? "A provider's bank payout failed" : 'A payment to a provider failed';
  const rows: Array<[string, string]> = [
    ['Provider', params.provider],
    ['Amount', params.amount],
    ...(params.booking ? [['Booking', params.booking] as [string, string]] : []),
    ['Why', params.why],
    ...(params.tries ? [['Tries so far', params.tries] as [string, string]] : []),
  ];
  return {
    subject: `${title}: ${params.provider}, ${params.amount}`,
    html: letter(P, {
      audience: 'alert',
      preview: `${esc(params.provider)}, ${esc(params.amount)}: ${esc(params.why)}`,
      content:
        eyebrow(P, params.kind === 'bank' ? 'Bank payout failed' : 'Payment failed') +
        headline(P, title) +
        panel(
          P,
          "What we know",
          `
        <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">${internalRows(P, rows)}
        </table>`,
          18,
        ) +
        note(P, `<strong>What happens next:</strong> ${esc(params.nextStep)}`, 0),
    }),
  };
}

/** A bank dispute that needs a person: one the amount couldn't be matched to
 *  a booking, or money to put right after one closed. Internal only. */
export function bankDisputeSupportEmail(params: {
  title: string;
  amount: string;
  reason: string;
  /** One line per booking on the disputed payment. */
  bookings: string[];
  nextStep: string;
}) {
  const P = PROVIDER;
  const rows: Array<[string, string]> = [
    ['Disputed', params.amount],
    ['Bank reason', params.reason],
    ...params.bookings.map((line, i) => [i === 0 ? 'Bookings' : '', line] as [string, string]),
  ];
  return {
    subject: `${params.title}: ${params.amount}`,
    html: letter(P, {
      audience: 'alert',
      preview: `${esc(params.amount)}: ${esc(params.title)}`,
      content:
        eyebrow(P, 'Bank dispute') +
        headline(P, esc(params.title)) +
        panel(
          P,
          'What we know',
          `
        <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">${internalRows(P, rows)}
        </table>`,
          18,
        ) +
        note(P, `<strong>What to do:</strong> ${esc(params.nextStep)}`, 0),
    }),
  };
}

export function moneySummaryEmail(params: {
  failed: MoneySummaryLine[];
  owed: MoneySummaryLine[];
  refunds: MoneySummaryLine[];
  unsentRefunds: MoneySummaryLine[];
}) {
  const P = PROVIDER;
  const total = params.failed.length + params.owed.length + params.refunds.length + params.unsentRefunds.length;
  const section = (label: string, lines: MoneySummaryLine[]) =>
    lines.length === 0
      ? ''
      : panel(
          P,
          `${label} (${lines.length})`,
          `
        <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">${lines
          .map(
            (l) => `
          <tr>
            <td valign="top" style="padding:7px 14px 7px 0;font-family:${BODY};color:${P.text};font-size:13px;line-height:1.6;">${esc(l.title)}</td>
            <td valign="top" align="right" style="padding:7px 0;font-family:${BODY};color:${P.text};font-size:13px;font-weight:700;line-height:1.6;white-space:nowrap;">${esc(l.amount)}</td>
          </tr>`,
          )
          .join('')}
        </table>`,
          16,
        );
  return {
    subject: `Today: ${total} money ${total === 1 ? 'thing' : 'things'} waiting`,
    html: letter(P, {
      audience: 'alert',
      preview: `${params.failed.length} failed, ${params.owed.length} owed, ${params.refunds.length} refund requests, ${params.unsentRefunds.length} refunds not sent`,
      content:
        eyebrow(P, 'Daily money summary') +
        headline(P, `${total} ${total === 1 ? 'thing is' : 'things are'} waiting`) +
        section('Failed payments to providers', params.failed) +
        section('Money providers owe', params.owed) +
        section('Refund requests', params.refunds) +
        section('Refunds that never went out', params.unsentRefunds) +
        note(P, 'Open Money (admin) in your settings in the CERVICED app to deal with these.', 0),
    }),
  };
}

// ---------------------------------------------------------------------------
// General welcome — the brand email
// ---------------------------------------------------------------------------
// Everything above is transactional: it confirms a thing that just happened,
// on the palette of the hat it happened to. This one is different in kind. It
// says what CERVICED *is* and what it offers, to someone who may have only
// just heard of it, so it gets its own editorial treatment rather than a
// fifth variation on the light transactional sheet.
//
// It runs on a deep aubergine ground with the real brand mark, and alternates
// dark and light panels so the two hats each get their own section in their
// own colour. Both hats are covered on purpose: a general welcome that only
// described booking would be selling half the product.

const BRAND = {
  ink:       '#2A1325', // deep aubergine — the ground
  onInk:     '#F7F1F4', // warm white — body text on the dark ground
  onInkSub:  '#C6A6BA', // muted plum-pink — secondary text on the dark ground
  rule:      '#4E2E45', // hairline on the dark ground
  blush:     '#FBF7F8', // client-side light panel (clientLightTheme bg)
  cream:     '#F5F1EC', // provider-side light panel (lightTheme bg)
  plum:      '#4A2340', // client accent — text on the light panels
  choc:      '#5C4033', // provider accent — text on the cream panel
  onLight:   '#000000',
  subLight:  '#8F7789',
  // Hairlines inside the light panels. Pre-flattened per panel because Outlook
  // drops rgba() and would render these as no rule at all — the same reason
  // the transactional palette above carries flattened tokens.
  ruleBlush: '#EAE3E6',
  ruleCream: '#E5DFD8',
};

/**
 * The brand photography. Tiles are all cropped to 4:5 so the two grid columns
 * line up; a ragged grid is the tell that images were dropped in untouched.
 */
const BRAND_PHOTOS = {
  hero: `${BRAND_ASSETS}/hero-hair.jpg`,
  provider: `${BRAND_ASSETS}/cornrows.jpg`,
  grid: [
    { url: `${BRAND_ASSETS}/braids.jpg`, label: 'Braids' },
    { url: `${BRAND_ASSETS}/blonde.jpg`, label: 'Colour' },
    { url: `${BRAND_ASSETS}/nails.jpg`, label: 'Nails' },
    { url: `${BRAND_ASSETS}/makeup.jpg`, label: 'Makeup' },
  ],
};

const CATEGORIES = ['Hair', 'Nails', 'Lashes', 'Brows', 'Makeup', 'Skin'];

/** Blush pill on the dark ground — the primary call to action. */
function brandButton(href: string, label: string) {
  return `
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">
        <tr><td align="center">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0">
            <tr><td align="center" bgcolor="${BRAND.blush}" style="background:${BRAND.blush};border-radius:100px;">
              <a href="${href}" style="display:inline-block;color:${BRAND.plum};font-family:${DISPLAY};font-size:14px;letter-spacing:2px;text-transform:uppercase;text-decoration:none;padding:17px 42px;">${label}</a>
            </td></tr>
          </table>
        </td></tr>
      </table>`;
}

/** Filled pill on a light panel — the secondary call to action. */
function brandButtonOnLight(href: string, label: string, colour: string) {
  return `
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">
        <tr><td align="center">
          <table role="presentation" border="0" cellpadding="0" cellspacing="0">
            <tr><td align="center" bgcolor="${colour}" style="background:${colour};border-radius:100px;">
              <a href="${href}" style="display:inline-block;color:#FFFFFF;font-family:${DISPLAY};font-size:13px;letter-spacing:2px;text-transform:uppercase;text-decoration:none;padding:15px 34px;">${label}</a>
            </td></tr>
          </table>
        </td></tr>
      </table>`;
}

/** A labelled offer line: bold term, then the plain-English explanation. */
function offerRow(term: string, copy: string, accent: string, rule: string) {
  return `
          <tr><td style="padding:11px 0;border-bottom:1px solid ${rule};">
            <div style="font-family:${DISPLAY};color:${accent};font-size:13px;letter-spacing:1.4px;text-transform:uppercase;line-height:1.4;margin-bottom:5px;">${term}</div>
            <div style="font-family:${BODY};color:${BRAND.subLight};font-size:14px;line-height:1.6;">${copy}</div>
          </td></tr>`;
}

/**
 * The general brand welcome.
 *
 * `images` is optional and every slot degrades to simply not being there:
 * a good half of mail clients block remote images by default, so the email
 * has to carry itself on type and colour alone regardless. Pass hosted URLs
 * (Supabase public storage) — never a data: URI, which Gmail strips.
 */
export function generalWelcomeEmail(params: {
  name?: string;
  images?: { hero?: string; provider?: string; grid?: { url: string; label: string }[] };
} = {}) {
  const first = firstNameOf(params.name);
  const greeting = first ? `Welcome, ${esc(first)}.` : 'Welcome.';
  const img = { ...BRAND_PHOTOS, ...(params.images ?? {}) };

  const heroImage = img.hero
    ? `
          <img src="${esc(img.hero)}" alt="" width="544" style="display:block;width:100%;max-width:544px;height:auto;border-radius:16px;margin:34px 0 0;" />`
    : '';

  const providerImage = img.provider
    ? `
            <img src="${esc(img.provider)}" alt="" width="500" style="display:block;width:100%;max-width:500px;height:auto;border-radius:12px;margin:0 0 24px;" />`
    : '';

  // Two columns of labelled tiles. The label is real text under each image,
  // not burnt into it, so a reader whose client blocks images still learns
  // what CERVICED covers — which is the whole job of this section.
  const tile = (t: { url: string; label: string }) => `
              <img src="${esc(t.url)}" alt="${esc(t.label)}" width="274" style="display:block;width:100%;height:auto;border-radius:12px;" />
              <p style="font-family:${DISPLAY};color:${BRAND.onInkSub};font-size:11px;letter-spacing:2px;text-transform:uppercase;line-height:1.4;padding-top:9px;">${esc(t.label)}</p>`;
  const grid = img.grid ?? [];
  const gridRows: string[] = [];
  for (let i = 0; i < grid.length; i += 2) {
    const left = grid[i];
    const right = grid[i + 1];
    gridRows.push(`
            <tr>
              <td width="50%" valign="top" style="padding:0 6px 18px 0;">${tile(left)}
              </td>
              <td width="50%" valign="top" style="padding:0 0 18px 6px;">${right ? tile(right) : ''}
              </td>
            </tr>`);
  }

  const chips = CATEGORIES.map(
    (c) => `<td style="padding:5px 4px;"><span style="display:inline-block;border:1px solid ${BRAND.rule};color:${BRAND.onInkSub};font-family:${BODY};font-size:12px;letter-spacing:1.2px;padding:8px 15px;border-radius:100px;white-space:nowrap;">${c}</span></td>`,
  ).join('');

  // The tiles say it better when they load; the chips are the fallback for
  // when there is no photography configured at all.
  const whatYoullFind = gridRows.length
    ? `
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">${gridRows.join('')}
          </table>`
    : `
          <table role="presentation" border="0" cellpadding="0" cellspacing="0" align="center"><tr>${chips}</tr></table>`;

  return {
    subject: 'Welcome to CERVICED — beauty at your fingertips',
    html: `<!DOCTYPE html>
<html lang="en" style="color-scheme:light only;">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light only" />
  <meta name="supported-color-schemes" content="light only" />
  <link href="${FONT_LINK}" rel="stylesheet" />
  <style>
    @import url('${FONT_LINK}');
    * { margin: 0; padding: 0; box-sizing: border-box; }
    ${LIGHT_ONLY_CSS}
    body { background-color: ${BRAND.ink}; font-family: ${BODY}; }
  </style>
</head>
<body style="background:${BRAND.ink};margin:0;padding:0;font-family:${BODY};">${preheader(
      'Find, book and keep the beauty professionals worth going back to — or run your own business on it.',
    )}
  <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="background:${BRAND.ink};">
    <tr><td align="center" style="padding:36px 16px 48px;">
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="max-width:560px;">

        <!-- Mark -->
        <tr><td align="center" style="padding-bottom:34px;">
          <img src="${BRAND_MARK}" alt="CERVICED" width="84" height="84" style="display:block;width:84px;height:84px;border-radius:20px;" />
        </td></tr>

        <!-- Hero -->
        <tr><td align="center" style="padding:0 8px 44px;">
          <p style="font-family:${BODY};color:${BRAND.onInkSub};font-size:11px;letter-spacing:3px;text-transform:uppercase;line-height:1.4;margin-bottom:18px;">${greeting}</p>
          <h1 style="font-family:${DISPLAY};color:${BRAND.onInk};font-size:40px;line-height:1.12;letter-spacing:0.5px;margin-bottom:20px;">Beauty at your<br />fingertips</h1>
          <p style="font-family:${BODY};color:${BRAND.onInkSub};font-size:15px;line-height:1.75;max-width:420px;margin:0 auto 30px;">CERVICED is where you find, book and keep the beauty professionals worth going back to — hair, nails, lashes, brows, makeup and skin, all in one place.</p>
          ${brandButton('cerviced://home', 'Explore CERVICED')}${heroImage}
        </td></tr>

        <!-- What you'll find -->
        <tr><td align="center" style="padding:0 0 34px;">
          <p style="font-family:${DISPLAY};color:${BRAND.onInkSub};font-size:11px;letter-spacing:2.5px;text-transform:uppercase;line-height:1.4;padding-bottom:18px;">What you'll find</p>
          ${whatYoullFind}
        </td></tr>

        <!-- Client side -->
        <tr><td style="padding-bottom:20px;">
          <div style="background:${BRAND.blush};border-radius:18px;padding:34px 30px;">
            <p style="font-family:${DISPLAY};color:${BRAND.plum};font-size:11px;letter-spacing:2.5px;text-transform:uppercase;line-height:1.4;margin-bottom:10px;">For booking</p>
            <h2 style="font-family:${DISPLAY};color:${BRAND.onLight};font-size:24px;line-height:1.25;letter-spacing:0.5px;margin-bottom:22px;">Find someone brilliant, then keep them</h2>
            <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%">
              ${offerRow('Discover', 'Search by service, area and availability — and see who can actually fit you in.', BRAND.plum, BRAND.ruleBlush)}
              ${offerRow('Real work', 'Every provider has a portfolio of what they have actually done, not stock photos.', BRAND.plum, BRAND.ruleBlush)}
              ${offerRow('Book &amp; manage', 'Book, reschedule or cancel in the app. Your provider is told either way.', BRAND.plum, BRAND.ruleBlush)}
              ${offerRow('Your people', 'Save the ones you love and rebook them in a couple of taps.', BRAND.plum, BRAND.ruleBlush)}
            </table>
          </div>
        </td></tr>

        <!-- Provider side -->
        <tr><td style="padding-bottom:40px;">
          <div style="background:${BRAND.cream};border-radius:18px;padding:34px 30px;">
            ${providerImage}<p style="font-family:${DISPLAY};color:${BRAND.choc};font-size:11px;letter-spacing:2.5px;text-transform:uppercase;line-height:1.4;margin-bottom:10px;">For working</p>
            <h2 style="font-family:${DISPLAY};color:${BRAND.onLight};font-size:24px;line-height:1.25;letter-spacing:0.5px;margin-bottom:16px;">Or run your whole business on it</h2>
            <p style="font-family:${BODY};color:${BRAND.subLight};font-size:14px;line-height:1.7;margin-bottom:22px;">CERVICED is both sides of the chair. If you take clients yourself, your profile, portfolio, prices, diary and bookings all live here — and you can wear both hats on one account.</p>
            <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin-bottom:24px;">
              ${offerRow('Your profile', 'Logo, portfolio, services and pricing — the shopfront clients actually see.', BRAND.choc, BRAND.ruleCream)}
              ${offerRow('Your diary', 'Set your hours and notice period. Bookings land straight in your schedule.', BRAND.choc, BRAND.ruleCream)}
              ${offerRow('Your terms', 'Deposits, cancellation windows and policies, applied for you at booking.', BRAND.choc, BRAND.ruleCream)}
            </table>
            ${brandButtonOnLight('cerviced://provider/profile', 'Become a provider', BRAND.choc)}
          </div>
        </td></tr>

        <!-- Footer -->
        <tr><td align="center" style="border-top:1px solid ${BRAND.rule};padding-top:28px;">
          <p style="font-family:${DISPLAY};color:${BRAND.onInk};font-size:15px;letter-spacing:5px;line-height:1.4;margin-bottom:10px;">CERVICED</p>
          <p style="font-family:${BODY};color:${BRAND.onInkSub};font-size:12px;line-height:1.7;margin-bottom:10px;">Questions? <a href="mailto:${SUPPORT_ADDRESS}" style="color:${BRAND.onInk};text-decoration:underline;">${SUPPORT_ADDRESS}</a></p>
          <p style="font-family:${BODY};color:${BRAND.onInkSub};font-size:11px;line-height:1.7;">You're receiving this because you joined CERVICED.<br />&copy; CERVICED &middot; cerviced.co</p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>`,
  };
}

// ---------------------------------------------------------------------------
// Fee payment request — the saved card couldn't be charged
// ---------------------------------------------------------------------------
// Sent when a provider's late-arrival or no-show fee was declined by the
// client's bank, or the bank wants the client to approve it. The button goes
// to Stripe's own page for the fee's invoice; the same fee can also be paid
// from the booking in the app, and it can only be paid once.
export function feePaymentRequestEmail(params: {
  name?: string;
  amount: string;
  feeLabel: string;
  providerName: string;
  service: string;
  payBy: string;
  payUrl: string;
  /** The saved card will be tried again automatically. */
  willRetry?: boolean;
}) {
  const first = firstNameOf(params.name);
  const P = CLIENT;
  const e = {
    amount: esc(params.amount),
    feeLabel: esc(params.feeLabel),
    providerName: esc(params.providerName),
    service: esc(params.service),
    payBy: esc(params.payBy),
  };
  return {
    subject: `Please pay your ${params.amount} ${params.feeLabel} to ${params.providerName}`,
    html: letter(P, {
      preview: `${e.providerName} couldn't take the ${e.feeLabel} from your saved card. Pay it by ${e.payBy}.`,
      content:
        eyebrow(P, 'Fee to pay') +
        headline(P, `${first ? `${esc(first)}, your` : 'Your'} ${e.amount} ${e.feeLabel}`) +
        lede(
          P,
          `${e.providerName} tried to charge the ${e.feeLabel} you agreed to when you booked ${e.service}, but your bank declined it or needs you to approve it. Nothing has been taken.`,
        ) +
        note(P, `Please pay it by ${e.payBy}. You can pay below, or from the booking in the CERVICED app.${params.willRetry ? ' We may also try your saved card again up to three times before then; you will only ever pay the fee once.' : ''} If you think the fee is wrong, contact ${e.providerName} in the app.`) +
        button(P, esc(params.payUrl), `Pay ${e.amount}`) +
        appHint(P),
    }),
  };
}
