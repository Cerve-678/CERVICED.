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
// Email design: black background, white type, and near-black content tiles.
// The colours are inline so clients that ignore style blocks still show black.
// ---------------------------------------------------------------------------

import { escapeHtml as esc } from './escapeHtml.ts';
import { TYPE_CHARSET, TYPE_MAX_LENGTH } from './typeImage.ts';
import { signTypeLink, typeLinkPayload, typeSecret, type TypeInk } from './typeSignature.ts';
import type { MoneySummaryLine } from './payoutRetry.ts';

const COLOR_SCHEME_CSS = ':root { color-scheme: dark; supported-color-schemes: dark; }';

interface EmailPalette {
  /** The page ground. */
  bg: string;
  /** The softest tile. */
  surface: string;
  /** A second, slightly deeper tile, so two tiles side by side read apart. */
  tile2: string;
  /** The one tile per email that holds what it's for (date, code, amount). */
  key: string;
  card: string;
  /** Buttons and links. */
  accent: string;
  /** Drawn ON TOP of a solid accent fill — never a hardcoded white. */
  onAccent: string;
  text: string;
  /** Running paragraphs: a shade softer than headings. */
  body: string;
  sub: string;
  border: string;
}

/**
 * Platinum and black, for every email on both hats (user, 2026-12-02: "chic
 * and luxurious, minimal" — no plum, no chocolate). One palette, so a client
 * and a provider email from CERVICED look like the same brand.
 */
const PLATINUM: EmailPalette = {
  bg:       '#000000',
  surface:  '#1A1A19',
  tile2:    '#222221',
  key:      '#2E2E2C',
  card:     '#111111',
  accent:   '#FFFFFF',
  onAccent: '#000000',
  text:     '#FFFFFF',
  body:     '#DAD9D5',
  sub:      '#9C9B97',
  border:   '#2C2C2A',
};

const KEY_LABEL_INK_DARK = '#A3A29E';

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

/**
 * Where the app buttons go. Gmail removes app links (cerviced://…) so a
 * button pointing at one does nothing there; these go to a page on
 * cerviced.co (waitlist/open/index.html) that opens the app. That page only
 * opens the two places listed here.
 */
const OPEN_APP_HOME = 'https://www.cerviced.co/open/?to=home';
const OPEN_APP_PROFILE = 'https://www.cerviced.co/open/?to=provider/profile';

// Brand assets live in the `public` bucket rather than being attached or
// inlined: Gmail strips data: URIs, and an attachment is a spam signal.
// Hosted URLs are the only thing that reliably renders.
const BRAND_ASSETS =
  'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/public/brand';

/** The CVD letters alone, black on transparent (assets/CVD.png with its pink
 *  ground cut away), 240×120. Signs off the foot of every email. */
/** The same letters in white, for dark mode (assets/cvd-white.png). */
const BRAND_MARK_WHITE = `${BRAND_ASSETS}/cvd-white.png`;

/**
 * A picture of black words, then its white twin for dark mode. `img` writes
 * one <img>; the white copy starts hidden (mso-hide for Outlook on a
 * computer) and the dark styles swap the two.
 */
function inkPair(img: (ink: TypeInk, cls: string, hidden: string) => string): string {
  return img('white', 'ink-w', '');
}

// ---------------------------------------------------------------------------
// Shell
// ---------------------------------------------------------------------------

/**
 * The inbox preview line, hidden inside the message itself.
 *
 * The padding characters after it are deliberate: without them the client
 * pulls the next visible text into the preview and the preheader runs
 * straight into the wordmark.
 */
function preheader(text: string) {
  const pad = '&#8199;&#65279;&#847; '.repeat(30);
  return `
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:transparent;opacity:0;">${text}</div>
  <div style="display:none;max-height:0;overflow:hidden;mso-hide:all;font-size:1px;line-height:1px;color:transparent;opacity:0;">${pad}</div>`;
}

/**
 * Every email: the word CERVICED at the top, the content straight on the
 * platinum ground (no white sheet — the tiles and lines carry the structure),
 * and the black CVD mark signing off the foot.
 */
function letter(
  P: EmailPalette,
  opts: {
    preview: string;
    content: string;
    /**
     * Who is reading. Everything here goes to a user except the support
     * report and the money alerts, which land in our own inbox — and telling
     * ourselves we're receiving it "because you have a CERVICED account",
     * above a support address that is the recipient, is nonsense.
     */
    audience?: 'user' | 'internal' | 'alert';
    /** The internal footer's last line: where this came from. Plain text. */
    footnote?: string;
    /** A user email's "why you got this" line, when it isn't the account.
     *  The code emails can't say "you have an account": the person may not. */
    reason?: string;
  },
) {
  const footer = opts.audience === 'internal' || opts.audience === 'alert'
    ? `
          <p style="font-family:${BODY};color:${P.sub};font-size:11px;letter-spacing:2.5px;text-transform:uppercase;">Support inbox</p>
          <p style="font-family:${BODY};color:${P.sub};font-size:11px;line-height:1.7;padding-top:12px;">${opts.audience === 'alert'
            ? 'Sent automatically when money in CERVICED needs a person.'
            : esc(opts.footnote ?? 'Filed from Report a Problem in the CERVICED app. Reply to reach the reporter.')}</p>`
    : `
          ${inkPair((_ink, cls, hidden) => `<img class="${cls}" src="${BRAND_MARK_WHITE}" alt="CVD" width="54" height="27" style="display:block;${hidden}width:54px;height:27px;margin:0 auto;border:0;" />`)}
          <p style="font-family:${BODY};color:${P.sub};font-size:11px;font-weight:600;line-height:1.7;padding-top:12px;"><a href="mailto:${SUPPORT_ADDRESS}" style="color:${P.sub};text-decoration:none;">${SUPPORT_ADDRESS}</a> &middot; cerviced.co</p>
          <p style="font-family:${BODY};color:${P.sub};font-size:11px;font-weight:600;line-height:1.7;">${opts.reason ?? "You're receiving this because you have a CERVICED account."}</p>`;
  return `<!DOCTYPE html>
<html lang="en" style="color-scheme:dark;background:#000000;">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="dark" />
  <meta name="supported-color-schemes" content="dark" />
  <link href="${FONT_LINK}" rel="stylesheet" />
  <style>
  </style>
  <style>
    @import url('${FONT_LINK}');
    * { margin: 0; padding: 0; box-sizing: border-box; }
    ${COLOR_SCHEME_CSS}
    html { background-color: ${P.bg}; }
    body { background-color: ${P.bg}; font-family: ${BODY}; }
    a { color: ${P.accent}; }
  </style>
</head>
<body class="body" bgcolor="${P.bg}" style="background:${P.bg};margin:0;padding:0;font-family:${BODY};">${preheader(opts.preview)}
  <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" bgcolor="${P.bg}" style="background:${P.bg};">
    <tr><td align="center" style="padding:34px 16px 40px;">
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="max-width:440px;">

        <!-- Wordmark -->
        <tr><td align="center" style="font-family:${DISPLAY};font-size:22px;letter-spacing:1.6px;line-height:1;color:${P.text};">${bakbak(P, 'CERVICED', { size: 22, width: 200, spacing: 1.6 }) ?? 'CERVICED'}</td></tr>

        <tr><td>${opts.content}
        </td></tr>

        <!-- Footer -->
        <tr><td align="center" style="padding-top:34px;">${footer}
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
// style at a time. Not every email is tiles (user, 2026-12-02: "they don't all
// need to lean bento grid"): an email with several things to show gets tiles;
// a notice reads as a short letter; a code or a refund leads with one big
// number; a booking's details sit in a list with thin lines.

// ---------------------------------------------------------------------------
// Bakbak as pictures of the words
// ---------------------------------------------------------------------------
// Gmail never loads a custom font, so the wordmark, headlines and big amounts
// are drawn as images in Bakbak by the email-type edge function (user,
// 2026-12-02). The words go in the alt text, styled like the headline, so a
// reader with images blocked still gets them. Codes and addresses stay real
// text so they can be copied. Anything the font can't draw (an emoji in a
// name, say) falls back to text.

const TYPE_URL = 'https://ztrfpfvvejzaysrelmfm.supabase.co/functions/v1/email-type';

/** HTML back to the plain words: the five entities esc() writes, and no tags. */
function plainWords(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&middot;/g, '·').replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** The words as a Bakbak image `width` CSS pixels wide, or null to fall back to text. */
function bakbak(P: EmailPalette, html: string, opts: { size: number; width: number; spacing: number }): string | null {
  const words = plainWords(html);
  const text = words.toUpperCase();
  if (!text || text.length > TYPE_MAX_LENGTH || !TYPE_CHARSET.test(text)) return null;
  const secret = typeSecret();
  if (!secret) return null;
  const src = (ink: TypeInk) => {
    const payload = typeLinkPayload(text, opts.size, opts.width, opts.spacing, ink);
    return `${TYPE_URL}?${payload}&sig=${signTypeLink(payload, secret)}`;
  };
  // Alt in the words' own case, so a screen reader reads a sentence.
  return inkPair((ink, cls, hidden) =>
    `<img class="${cls}" src="${esc(src(ink))}" alt="${esc(words)}" width="${opts.width}" style="display:block;${hidden}margin:0 auto;width:${opts.width}px;max-width:100%;height:auto;border:0;font-family:${DISPLAY};font-size:${opts.size}px;line-height:1.1;letter-spacing:${opts.spacing}px;text-transform:uppercase;color:${P.text};text-align:center;" />`);
}

/** Classifies the email, small and lowercase. Always above the headline. */
function eyebrow(P: EmailPalette, label: string) {
  return `
      <p style="font-family:${BODY};color:${P.sub};font-size:11px;font-weight:700;letter-spacing:2.2px;text-transform:lowercase;text-align:center;line-height:1.4;padding-top:26px;">${label}</p>`;
}

/**
 * `picture: false` keeps a headline as text when it carries something personal
 * we'd rather not put in an image link (a client's name in a refund request,
 * a provider-written Info Pack title, our own inbox's reports): image links
 * pass through mail providers' proxies and our logs.
 */
function headline(P: EmailPalette, title: string, picture = true) {
  const picture_ = picture ? bakbak(P, title, { size: 27, width: 340, spacing: 0.4 }) : null;
  return picture_
    ? `
      <div style="padding-top:8px;">${picture_}</div>`
    : `
      <h1 style="font-family:${DISPLAY};font-weight:400;color:${P.text};font-size:27px;letter-spacing:0.4px;line-height:1.08;text-transform:uppercase;text-align:center;padding-top:8px;">${title}</h1>`;
}

/** The short line under the headline, centred and quiet. */
function standfirst(P: EmailPalette, html: string) {
  return `
      <p style="font-family:${BODY};color:${P.sub};font-size:14px;font-weight:600;line-height:1.55;text-align:center;padding:10px 12px 0;">${html}</p>`;
}

/** A running paragraph, for emails that read as a short letter. */
function lede(P: EmailPalette, html: string) {
  return `
      <p style="font-family:${BODY};color:${P.body};font-size:14.5px;font-weight:500;line-height:1.7;padding:18px 6px 0;">${html}</p>`;
}

/** A small centred line under a button or at the end: the fine print. */
function after(P: EmailPalette, html: string) {
  return `
      <p style="font-family:${BODY};color:${P.sub};font-size:12.5px;font-weight:600;line-height:1.6;text-align:center;padding:16px 10px 0;">${html}</p>`;
}

type TileTone = 'soft' | 'mid' | 'key' | 'white';
interface Tile { tone: TileTone; label: string; html: string }

function tileCell(P: EmailPalette, t: Tile, width: string) {
  const fill = t.tone === 'key' ? P.key : t.tone === 'mid' ? P.tile2 : t.tone === 'white' ? P.card : P.surface;
  const edge = t.tone === 'white' ? `border:1px solid ${P.border};` : '';
  const labelInk = t.tone === 'key' ? KEY_LABEL_INK_DARK : P.sub;
  return `<td valign="top" width="${width}" bgcolor="${fill}" style="background:${fill};${edge}border-radius:20px;padding:14px 15px 15px;">
              <p style="font-family:${BODY};color:${labelInk};font-size:10.5px;font-weight:700;letter-spacing:2.2px;text-transform:lowercase;line-height:1.4;">${t.label}</p>${t.html}
            </td>`;
}

/** A column of tiles stacked in one cell, so one tall tile can sit beside two. */
function tileStack(P: EmailPalette, stack: Tile[]) {
  return stack
    .map((t, i) => `
              <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0"${i > 0 ? ' style="margin-top:8px;"' : ''}><tr>${tileCell(P, t, '100%')}</tr></table>`)
    .join('');
}

/**
 * The bento grid: rows of one or two tiles. A cell given an array stacks its
 * tiles, which is how a tall tile sits beside two short ones. Tables with
 * coloured cells, so the grid holds with images blocked; Outlook on a
 * computer squares the corners off, and the layout survives that.
 */
function tiles(P: EmailPalette, rows: Array<Array<Tile | Tile[]>>) {
  const gap = `<td width="8" style="font-size:0;line-height:0;">&nbsp;</td>`;
  const body = rows
    .map((row) => {
      const cells = row
        .map((c) =>
          Array.isArray(c)
            ? `<td valign="top" width="${row.length === 1 ? '100%' : '50%'}" style="padding:0;">${tileStack(P, c)}
            </td>`
            : tileCell(P, c, row.length === 1 ? '100%' : '50%'),
        )
        .join(gap);
      return `
          <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="table-layout:fixed;margin-top:8px;"><tr>
            ${cells}
          </tr></table>`;
    })
    .join('');
  return `
      <div style="padding-top:12px;">${body}
      </div>`;
}

/** Tile text, at the three sizes the grid uses. */
function tileBig(P: EmailPalette, html: string) {
  return `
              <p style="font-family:${BODY};color:${P.text};font-size:36px;font-weight:700;letter-spacing:-1px;line-height:0.98;text-transform:lowercase;padding-top:8px;">${html}</p>`;
}
function tileMid(P: EmailPalette, html: string) {
  return `
              <p style="font-family:${BODY};color:${P.text};font-size:21px;font-weight:700;letter-spacing:-0.3px;line-height:1.12;padding-top:6px;">${html}</p>`;
}
function tileText(P: EmailPalette, html: string, strong = false) {
  return `
              <p style="font-family:${BODY};color:${P.text};font-size:${strong ? 14 : 13}px;font-weight:${strong ? 700 : 600};line-height:1.45;padding-top:6px;">${html}</p>`;
}
function tileLink(P: EmailPalette, href: string, label: string) {
  return `
              <p style="padding-top:8px;"><a href="${href}" style="font-family:${BODY};color:${P.text};font-size:12px;font-weight:700;text-decoration:underline;">${label}</a></p>`;
}

/** Details as a list with thin lines: a small label left, the value right. */
function rows(P: EmailPalette, pairs: Array<[string, string]>) {
  const body = pairs
    .map(
      ([label, value]) => `
          <tr>
            <td valign="top" style="border-bottom:1px solid ${P.border};padding:13px 12px 12px 0;font-family:${BODY};color:${P.sub};font-size:10.5px;font-weight:700;letter-spacing:2.2px;text-transform:lowercase;line-height:1.5;white-space:nowrap;">${label}</td>
            <td valign="top" align="right" style="border-bottom:1px solid ${P.border};padding:12px 0;font-family:${BODY};color:${P.text};font-size:14px;font-weight:700;line-height:1.45;">${value}</td>
          </tr>`,
    )
    .join('');
  return `
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-top:22px;border-top:1px solid ${P.border};">${body}
      </table>`;
}

/**
 * One big thing, set large in Bakbak: a code, an amount, an address.
 * `picture`: draw it as a Bakbak image (amounts, step counts). Leave it off
 * for anything someone needs to copy, like a code or an address.
 */
function bigType(P: EmailPalette, html: string, caption?: string, size = 46, picture = false) {
  const spacing = size >= 40 ? 6 : 0.5;
  const image = picture ? bakbak(P, html, { size, width: 340, spacing }) : null;
  return (image
    ? `
      <div style="padding-top:26px;">${image}</div>`
    : `
      <p style="font-family:${DISPLAY};color:${P.text};font-size:${size}px;letter-spacing:${spacing}px;line-height:1.08;text-align:center;padding-top:26px;">${html}</p>`) + (caption ? `
      <p style="font-family:${BODY};color:${P.sub};font-size:11px;font-weight:700;letter-spacing:2.2px;text-transform:lowercase;text-align:center;padding-top:10px;">${caption}</p>` : '');
}

/** A white box with a thin edge: the one line in a notice not to skim past. */
function box(P: EmailPalette, label: string, html: string) {
  return `
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-top:20px;">
        <tr><td bgcolor="${P.card}" style="background:${P.card};border:1px solid ${P.border};border-radius:18px;padding:14px 16px 15px;">
          <p style="font-family:${BODY};color:${P.sub};font-size:10.5px;font-weight:700;letter-spacing:2.2px;text-transform:lowercase;line-height:1.4;">${label}</p>
          <p style="font-family:${BODY};color:${P.text};font-size:13.5px;font-weight:600;line-height:1.6;padding-top:4px;">${html}</p>
        </td></tr>
      </table>`;
}

/** A tinted panel with a label, for the internal emails' report details. */
function panel(P: EmailPalette, label: string, inner: string, padBottom = 18) {
  return `
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-top:22px;">
        <tr><td bgcolor="${P.surface}" style="background:${P.surface};border-radius:20px;padding:16px 18px ${padBottom}px;">
          <p style="font-family:${BODY};color:${P.sub};font-size:10.5px;font-weight:700;letter-spacing:2.2px;text-transform:lowercase;line-height:1.4;padding-bottom:8px;">${label}</p>${inner}
        </td></tr>
      </table>`;
}

/** A quiet aside under the content. */
function note(P: EmailPalette, html: string) {
  return `
      <p style="font-family:${BODY};color:${P.body};font-size:13px;font-weight:600;line-height:1.7;padding:18px 6px 0;">${html}</p>`;
}

/**
 * The call to action, a black pill. Built on a table cell with a bgcolor
 * attribute rather than a styled <a> alone, so Outlook still paints the fill
 * (it renders the pill as a rectangle, which is the correct thing to degrade
 * to). Outline for an email that only keeps you informed; filled where it
 * asks you to do something. Manage booking is always outlined: the filled
 * white pill vanished in a mail app's dark mode on the confirmation, while
 * the address email's outlined one showed (user, 2026-12-24).
 */
function button(P: EmailPalette, href: string, label: string, outline = false) {
  const fill = outline ? P.bg : P.accent;
  const ink = outline ? P.text : P.onAccent;
  return `
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-top:22px;">
        <tr><td align="center" bgcolor="${fill}" style="background:${fill};border-radius:100px;${outline ? `border:1px solid ${P.text};` : ''}">
          <a href="${href}" style="display:block;color:${ink};font-family:${BODY};font-size:13px;font-weight:700;letter-spacing:0.3px;text-transform:lowercase;text-decoration:none;padding:15px 20px;">${label}</a>
        </td></tr>
      </table>`;
}

function appHint(P: EmailPalette) {
  return after(P, 'Not working? Open the CERVICED app on your phone.');
}

/** Our own public storage: the only place an email loads a picture from. */
const STORAGE_PUBLIC = 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/object/public/';
/** The same files through Supabase's image transform, which crops to a size. */
const STORAGE_RENDER = 'https://ztrfpfvvejzaysrelmfm.supabase.co/storage/v1/render/image/public/';

/**
 * A photo or logo link, cropped to exactly `width`×`height` (drawn at three
 * times that, for iPhone screens), or null when it isn't one an email may load.
 *
 * Only our own storage: a provider can set their own logo or photo link, and
 * a picture from anyone else's server would tell them when, and from where, a
 * client opened the email. Only plain path characters, and any query dropped,
 * so the link can't carry anything but the file.
 */
function croppedImage(url: string, width: number, height: number): string | null {
  const u = url.trim().split('?')[0];
  if (!u.startsWith(STORAGE_PUBLIC)) return null;
  if (!/^[A-Za-z0-9:/._~%+=-]+$/.test(u)) return null;
  // Nothing that could step out of the storage folder once a mail client
  // tidies the path: no dot segments, encoded or not, and no empty segments.
  const rest = u.slice(STORAGE_PUBLIC.length);
  if (/\.\.|%2e|\/\//i.test(rest)) return null;
  return `${STORAGE_RENDER}${rest}?width=${width * 3}&height=${height * 3}&resize=cover`;
}

/**
 * A photo cut into an oval or circle (photos and logos only: user,
 * 2026-12-02, "oval doesn't mean everything should be oval").
 *
 * A plain <img> with rounded corners, already cropped to the exact shape by
 * the storage transform. Gmail keeps the rounding on an image, and an image
 * cropped to size needs no object-fit, which Gmail ignores. (The first
 * version painted the photo as a cell background; Gmail showed those as
 * empty shapes.) Outlook on a computer squares the corners off.
 *
 * A photo that doesn't load must leave nothing behind (user, 2026-12-15: a
 * booking email showed "the cover just there empty"). So a photo has no fill
 * of its own, and no set height: the transform already crops it to the
 * oval's shape, so a loaded photo is the right height anyway, while one that
 * fails folds away instead of holding open an empty oval.
 */
function ovalPhoto(url: string, width: number, height: number, logo = false) {
  const src = croppedImage(url, width, height);
  if (!src) return '';
  return `<img${logo ? ' class="keep-white"' : ''} src="${esc(src)}" alt="" width="${width}" style="display:block;margin:0 auto;width:${width}px;height:auto;border-radius:50%;border:0;${logo ? WHITE_PLATE : ''}" />`;
}

/**
 * A logo's ground: white in light and dark, since a logo is often dark words
 * on nothing. The gradient is for Gmail, which inverts colours but leaves
 * gradients alone; `.keep-white` is for Apple Mail's dark styles.
 */
const WHITE_PLATE = 'background:#FFFFFF;background-image:linear-gradient(#FFFFFF,#FFFFFF);';

/** One oval photo, centred above the headline. */
function heroOval(P: EmailPalette, url: string) {
  return `
      <div style="padding-top:22px;">${ovalPhoto(url, 210, 350)}</div>`;
}

/** Three ovals, the middle one taller: the welcome emails' opening. Sized to
 *  fit a small phone (343px of content) without squeezing. */
function ovalTrio(P: EmailPalette, urls: [string, string, string]) {
  return `
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-top:22px;"><tr>
        <td align="center" valign="bottom" style="padding-bottom:18px;">${ovalPhoto(urls[0], 98, 164)}</td>
        <td align="center" valign="bottom">${ovalPhoto(urls[1], 122, 204)}</td>
        <td align="center" valign="bottom" style="padding-bottom:18px;">${ovalPhoto(urls[2], 98, 164)}</td>
      </tr></table>`;
}

/** A provider's own logo, just in a circle, centred: the welcomes' opening
 *  (user, 2026-12-02: "just in a circle and then the boxes under"). Empty
 *  when the logo link isn't one an email may load, so the caller falls back. */
function logoCircle(P: EmailPalette, url: string | null | undefined) {
  const logo = url ? ovalPhoto(url, 140, 140, true) : '';
  return logo ? `
      <div style="padding-top:24px;">${logo}</div>` : '';
}

/**
 * A provider's own logo beside two facts (user, 2026-12-02, option C of four):
 * the logo on the left in a plain white tile, two tiles stacked on the right.
 * Minimal on purpose: no card shapes or frames around the logo. Empty when the
 * logo link isn't one an email may load, so the caller falls back.
 */
function logoSplit(P: EmailPalette, url: string | null | undefined, right: [Tile, Tile]) {
  const logo = url ? ovalPhoto(url, 116, 116, true) : '';
  if (!logo) return '';
  return `
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="table-layout:fixed;margin-top:20px;"><tr>
        <td class="keep-white" valign="middle" width="50%" bgcolor="${P.card}" style="${WHITE_PLATE}border:1px solid ${P.border};border-radius:22px;padding:16px 10px;">${logo}
        </td>
        <td width="8" style="font-size:0;line-height:0;">&nbsp;</td>
        <td valign="top" width="50%" style="padding:0;">${tileStack(P, right)}
        </td>
      </tr></table>`;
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
  const P = PLATINUM;
  const [braids, colour, nails] = BRAND_PHOTOS.grid;
  return {
    subject: `Welcome to CERVICED${first ? `, ${first}` : ''} ✨`,
    html: letter(P, {
      preview: 'Your account is ready. Find, book and keep the beauty professionals worth going back to.',
      content:
        ovalTrio(P, [braids.url, BRAND_PHOTOS.hero, colour.url]) +
        eyebrow(P, 'Welcome') +
        headline(P, `Welcome${first ? `, ${esc(first)}` : ''}`) +
        standfirst(P, 'Find, book and keep the beauty professionals worth going back to.') +
        tiles(P, [
          [
            { tone: 'soft', label: 'Explore', html: tileText(P, 'Save looks you love', true) + `
              <div style="padding-top:10px;">${ovalPhoto(nails.url, 110, 146)}</div>` },
            [
              { tone: 'key', label: 'Book', html: tileText(P, 'More than one provider in one go', true) },
              { tone: 'mid', label: 'Becca', html: tileText(P, 'Ask anything about your beauty', true) },
            ],
          ],
          [{ tone: 'white', label: 'Reminders', html: tileText(P, 'We’ll tell you when you’re due again, and when your favourite providers release new slots.') }],
        ]) +
        button(P, OPEN_APP_HOME, 'Explore CERVICED'),
    }),
  };
}

/** The four steps a full provider (services, prices, availability here) takes. */
const PROVIDER_GO_LIVE_STEPS = [
  'Your profile and logo',
  'Your portfolio work',
  'Your services and prices',
  'Your availability',
] as const;

export function providerWelcomeEmail(params: { name: string; businessName?: string; logoUrl?: string | null }) {
  const first = firstNameOf(params.name);
  const display = params.businessName || first;
  const P = PLATINUM;
  const [s1, s2, s3, s4] = PROVIDER_GO_LIVE_STEPS;
  const grid = BRAND_PHOTOS.grid;
  const logo = logoCircle(P, params.logoUrl);
  return {
    subject: `Welcome to CERVICED${display ? `, ${display}` : ''} — your profile is ready 🎉`,
    html: letter(P, {
      preview: 'Your provider account is set up. Four steps and clients can start booking you.',
      content:
        (logo || ovalTrio(P, [grid[0].url, BRAND_PHOTOS.provider, grid[2].url])) +
        eyebrow(P, 'Welcome') +
        headline(P, `Welcome${display ? `, ${esc(display)}` : ''}`) +
        standfirst(P, 'Your provider account is set up. Four steps and clients can start booking you.') +
        tiles(P, [
          [{ tone: 'key', label: 'Step 1', html: tileText(P, s1, true) }, { tone: 'mid', label: 'Step 2', html: tileText(P, s2, true) }],
          [{ tone: 'soft', label: 'Step 3', html: tileText(P, s3, true) }, { tone: 'white', label: 'Step 4', html: tileText(P, s4, true) }],
          [{ tone: 'white', label: 'Good to know', html: tileText(P, 'Clients look at portfolio photos first. Five minutes adding your best work now goes a long way.') }],
        ]) +
        button(P, OPEN_APP_PROFILE, 'Set up my profile') +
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
  const P = PLATINUM;
  return {
    subject: `You're a client now too${first ? `, ${first}` : ''} ✨`,
    html: letter(P, {
      preview: 'Same login, second hat. You can now book other beauty professionals for yourself.',
      content:
        eyebrow(P, 'Both hats, one account') +
        headline(P, "You're a client now too") +
        lede(
          P,
          `${first ? `Hi ${esc(first)}, your` : 'Your'} CERVICED account now has both hats. Your business is exactly as you left it, and from today you can book other beauty professionals for yourself as well, on the same login.`,
        ) +
        lede(
          P,
          'Switch between your two hats any time from your account screen. Your provider profile, services and bookings are untouched, and nothing you do as a client is visible to your own clients.',
        ) +
        button(P, OPEN_APP_HOME, 'Start browsing', true),
    }),
  };
}

export function providerHatAddedEmail(params: { name: string; businessName?: string }) {
  const first = firstNameOf(params.name);
  const display = params.businessName || first;
  const P = PLATINUM;
  return {
    subject: `You're a provider now too${display ? `, ${display}` : ''} 🎉`,
    html: letter(P, {
      preview: 'Same login, second hat. Set up your profile and clients can start booking you.',
      content:
        eyebrow(P, 'Both hats, one account') +
        headline(P, "You're a provider now too") +
        lede(
          P,
          `${first ? `Hi ${esc(first)}, your` : 'Your'} CERVICED account now has both hats. Your client side carries on exactly as before, with your bookings and saved providers as they were. Here’s what to do so clients can find and book you.`,
        ) +
        rows(P, PROVIDER_GO_LIVE_STEPS.map((step, i) => [`Step ${i + 1}`, step] as [string, string])) +
        button(P, OPEN_APP_PROFILE, 'Set up my profile') +
        after(P, 'Switch between your two hats any time from your account screen.'),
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
export function linkOnlyWelcomeEmail(params: { name: string; businessName?: string; logoUrl?: string | null }) {
  const first = firstNameOf(params.name);
  const display = params.businessName || first;
  const P = PLATINUM;
  const logo = logoCircle(P, params.logoUrl);
  const [s1, s2, s3, s4] = LINK_ONLY_GO_LIVE_STEPS;
  return {
    subject: `Welcome to CERVICED${display ? `, ${display}` : ''} — four steps to go live`,
    html: letter(P, {
      preview: 'Clients find you here and book on your own page. Four quick steps and your profile goes live.',
      content:
        (logo || heroOval(P, BRAND_PHOTOS.provider)) +
        eyebrow(P, 'Welcome') +
        headline(P, `Welcome${display ? `, ${esc(display)}` : ''}`) +
        standfirst(
          P,
          'Clients find you on CERVICED and tap Book to go straight to your own booking page, so you keep taking bookings exactly where you do now.',
        ) +
        tiles(P, [
          [{ tone: 'key', label: 'Step 1', html: tileText(P, s1, true) }, { tone: 'mid', label: 'Step 2', html: tileText(P, s2, true) }],
          [{ tone: 'soft', label: 'Step 3', html: tileText(P, s3, true) }, { tone: 'white', label: 'Step 4', html: tileText(P, s4, true) }],
        ]) +
        box(
          P,
          'Goes live by itself',
          'The moment all four are done, your profile goes live. Portfolio photos are what clients look at first, so add your best work.',
        ) +
        button(P, OPEN_APP_PROFILE, 'Finish my profile') +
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
  const P = PLATINUM;
  return {
    subject: `You're a professional on CERVICED now too${display ? `, ${display}` : ''}`,
    html: letter(P, {
      preview: 'Same login, two hats. Here is how they work, and what clients will see.',
      content:
        eyebrow(P, 'Both hats, one account') +
        headline(P, "You're a professional now too") +
        lede(
          P,
          `${first ? `Hi ${esc(first)}, your` : 'Your'} CERVICED account now has a professional profile clients can find. Switch between your two hats any time from your account screen. Your client side stays private: your bookings and saved providers are never shown to your clients.`,
        ) +
        rows(P, [
          ['Found by', 'Name, category, speciality and area'],
          ['Book', 'Goes straight to your own booking page'],
          ['Saves', 'Clients who save you hear your announcements'],
          ['Analytics', 'Book taps, profile views and saves'],
        ]) +
        box(P, 'To go live', 'Add your logo, an About, your opening hours and at least one portfolio photo.') +
        button(P, OPEN_APP_PROFILE, 'Finish my profile') +
        appHint(P),
    }),
  };
}

/** A link-only pro adding the client hat. The general clientHatAddedEmail
 *  tells them their "services and bookings are untouched", and a link-only
 *  pro has neither here. */
export function linkOnlyClientHatAddedEmail(params: { name: string }) {
  const first = firstNameOf(params.name);
  const P = PLATINUM;
  return {
    subject: `You're a client now too${first ? `, ${first}` : ''} ✨`,
    html: letter(P, {
      preview: 'Same login, two hats. Here is how they work, and what you can do as a client.',
      content:
        eyebrow(P, 'Both hats, one account') +
        headline(P, "You're a client now too") +
        lede(
          P,
          `${first ? `Hi ${esc(first)}, you` : 'You'} can now book other beauty professionals for yourself. Your professional profile, portfolio and booking link carry on as before, and nothing you do as a client is shown to your own clients.`,
        ) +
        lede(P, 'Switch between your two hats any time from your account screen. Booked a pro on their own page? Add it to Upcoming so everything stays in one place.') +
        button(P, OPEN_APP_HOME, 'Start browsing', true),
    }),
  };
}

/** Sent once, when a link-only profile first goes live. Their logo sits
 *  beside their page link (user, 2026-12-02): it's their business going up. */
export function linkOnlyLiveEmail(params: {
  name: string;
  businessName?: string;
  logoUrl?: string | null;
  /** www.cerviced.co/@handle, when the profile has a handle. */
  pageUrl?: string | null;
}) {
  const first = firstNameOf(params.name);
  const display = params.businessName || first;
  const P = PLATINUM;
  const page = params.pageUrl?.trim();
  const pageText = page ? esc(page.replace(/^https?:\/\/(www\.)?/, '')) : '';
  const split = logoSplit(P, params.logoUrl, [
    page
      // The handle on its own line, and free to wrap: the tile is half the
      // email's width, and a long handle would otherwise push it wider.
      ? { tone: 'key', label: 'Your page', html: tileText(P, `<span style="word-break:break-all;">${pageText.replace('/@', '/<br />@')}</span>`, true) }
      : { tone: 'key', label: 'Found by', html: tileText(P, 'Name, category, speciality and area', true) },
    { tone: 'mid', label: 'Clients see', html: tileText(P, 'Your work in Explore, and a Book button') },
  ]);
  // No logo an email can show: the tiles alone.
  const fallbackTiles = tiles(P, [
    ...(page
      ? [[{ tone: 'key', label: 'Your page', html: tileMid(P, pageText) + tileText(P, 'Share it wherever clients find you now.') } as Tile]]
      : []),
    [
      { tone: 'soft', label: 'Saves', html: tileText(P, 'Clients who save you hear your announcements', true) },
      { tone: 'mid', label: 'Analytics', html: tileText(P, 'Book taps, profile views and saves', true) },
    ],
    [{ tone: 'white', label: 'Keep it fresh', html: tileText(P, 'New portfolio photos also appear in Explore, which is where most clients discover someone new.') }],
  ]);
  return {
    subject: `You're live on CERVICED${display ? `, ${display}` : ''} 🎉`,
    html: letter(P, {
      preview: 'Clients can now find you on CERVICED and tap Book to reach your booking page.',
      content:
        eyebrow(P, "You're live") +
        headline(P, `${display ? `${esc(display)} is` : "You're"} live`) +
        (split
          ? split + after(P, 'Clients who save you hear your announcements. Analytics shows your Book taps, profile views and saves.')
          : standfirst(P, 'Clients can find you by name, category, speciality and area, see your work in Explore, and tap Book to go straight to your own booking page.') +
            fallbackTiles) +
        button(P, OPEN_APP_PROFILE, 'See my profile') +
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
  const P = PLATINUM;
  const count = params.remaining.length;
  const left = count === 1 ? 'one step' : `${count} steps`;
  return {
    subject: `You're ${left} from going live on CERVICED`,
    html: letter(P, {
      preview: `Finish ${left} and clients can find you and book on your own page.`,
      content:
        eyebrow(P, 'Almost there') +
        headline(P, `${display ? `${esc(display)}, you're` : "You're"} nearly live`) +
        bigType(P, count === 1 ? '1 STEP' : `${count} STEPS`, 'left to go live', 40, true) +
        rows(P, params.remaining.map((step) => ['To do', esc(step)] as [string, string])) +
        button(P, OPEN_APP_PROFILE, 'Finish my profile') +
        after(P, "Your profile isn't showing to clients yet. It goes live by itself once these are done, so clients can find you and tap Book to go straight to your booking page."),
    }),
  };
}

// Account-level rather than hat-specific — it can reach either hat.
export function passwordChangedEmail(params: { name: string }) {
  const first = firstNameOf(params.name);
  const P = PLATINUM;
  return {
    subject: 'Your CERVICED password was changed',
    html: letter(P, {
      preview: "If this wasn't you, contact support straight away.",
      content:
        eyebrow(P, 'Security notice') +
        headline(P, 'Your password was changed') +
        lede(
          P,
          `${first ? `Hi ${esc(first)}, this` : 'This'} confirms the password on your CERVICED account was just changed. You can use your new password to sign in from now on.`,
        ) +
        box(
          P,
          "Wasn't you?",
          `Someone else may have access to your account. Contact <a href="mailto:${SUPPORT_ADDRESS}" style="color:${P.text};text-decoration:underline;">${SUPPORT_ADDRESS}</a> right away and we'll secure it.`,
        ) +
        after(P, "If you made the change yourself, there's nothing else to do."),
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
// The code is set whole, large, in Bakbak (user, 2026-12-02). Whole rather than
// one box per digit: the boxes needed Go's `slice` on the token, and Supabase
// has no fallback for a template that fails while rendering, so a token of an
// unexpected length meant no email at all. The whole token can't fail.

/** Supabase's placeholders. Not ours to fill in, and never escaped. */
const AUTH_TOKEN = '{{ .Token }}';
const AUTH_EMAIL = '{{ .Email }}';

/** Matches `otp_expiry = 3600` in supabase/config.toml. Change both together. */
const AUTH_CODE_EXPIRY = 'Expires in 1 hour';

function authCodeEmail(opts: {
  subject: string;
  preview: string;
  kicker: string;
  title: string;
  /** HTML. */
  instruction: string;
  ignore: string;
  sentBecause: string;
}) {
  const P = PLATINUM;
  return {
    subject: opts.subject,
    html: letter(P, {
      preview: opts.preview,
      reason: opts.sentBecause,
      content:
        eyebrow(P, opts.kicker) +
        headline(P, opts.title) +
        standfirst(P, opts.instruction) +
        bigType(P, AUTH_TOKEN, `${AUTH_CODE_EXPIRY.toLowerCase()} · don't share it`) +
        after(P, opts.ignore),
    }),
  };
}

export function signupCodeEmail() {
  const P = PLATINUM;
  return authCodeEmail({
    subject: `Your CERVICED verification code: ${AUTH_TOKEN}`,
    preview: `${AUTH_TOKEN} is your CERVICED verification code. ${AUTH_CODE_EXPIRY}.`,
    kicker: 'Last step',
    title: "Here's your code",
    instruction: `Enter it on CERVICED to confirm <span style="color:${P.text};font-weight:700;word-break:break-word;">${AUTH_EMAIL}</span>`,
    ignore: "Didn't sign up? You can ignore this email. This address won't be verified without the code.",
    sentBecause: 'Sent because this address was entered on CERVICED.',
  });
}

export function recoveryCodeEmail() {
  const P = PLATINUM;
  return authCodeEmail({
    subject: `Your CERVICED password reset code: ${AUTH_TOKEN}`,
    preview: `${AUTH_TOKEN} is your CERVICED password reset code. ${AUTH_CODE_EXPIRY}.`,
    kicker: 'Reset your password',
    title: "Here's your reset code",
    instruction: `Enter it on CERVICED, then choose a new password for <span style="color:${P.text};font-weight:700;word-break:break-word;">${AUTH_EMAIL}</span>`,
    ignore: "Didn't ask for this? You can ignore this email and your password stays exactly as it is.",
    sentBecause: 'Sent because a password reset was requested for this address.',
  });
}

// Supabase sends this one, its "Magic Link" template, for a code to an address
// that already has an account: signing in on the website, and the code that
// confirms a late cancel from a Manage booking link.
export function signInCodeEmail() {
  const P = PLATINUM;
  return authCodeEmail({
    subject: `Your CERVICED sign-in code: ${AUTH_TOKEN}`,
    preview: `${AUTH_TOKEN} is your CERVICED sign-in code. ${AUTH_CODE_EXPIRY}.`,
    kicker: 'Sign in',
    title: "Here's your sign-in code",
    instruction: `Enter it on CERVICED to carry on as <span style="color:${P.text};font-weight:700;word-break:break-word;">${AUTH_EMAIL}</span>`,
    ignore: "Didn't ask for this? You can ignore this email. No one can sign in without the code.",
    sentBecause: 'Sent because this address was entered on CERVICED.',
  });
}

// ---------------------------------------------------------------------------
// Booking confirmation — and the request that comes before it
// ---------------------------------------------------------------------------
// On the shared letter() shell since 2026-12-02, like every other email. The
// provider's own work in an oval when there's a photo, then the date in the
// one dark tile, where and the payment state beside it, and the itemised
// receipt in a white tile under them.
//
// Money wording follows the app's calculateBookingPaymentBreakdown: paid state
// comes from payment_status, never payment_type (a hand-added booking is
// payment_type 'full' with nothing paid), and the payment rows are two figures:
// Paid (what left the card, platform fee included) and Due at Appointment.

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
  /** £ the artist's loyalty card reward took off. Also already out of
   *  basePrice, and its own line. */
  loyaltyDiscount?: number;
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
  /** The emails still to come about this booking, listed under "What happens
   *  next" on a confirmed booking. Only what will really be sent:
   *  `reminder` when the day-before reminder will go out (they have
   *  reminders on, and it's at least two days away), `addressComing` when
   *  the provider's address is held back until nearer the time. */
  whatNext?: { reminder: boolean; addressComing: boolean };
  /** The provider put this booking in themselves (bookings.added_by_provider).
   *  Nothing was paid through CERVICED, so the price reads as due at the
   *  appointment, and the email says the provider booked them in. */
  addedByProvider?: boolean;
  /** The booking's private www.cerviced.co/booking link (_shared/manageLink.ts),
   *  or null when the link secret isn't set. */
  manageUrl?: string | null;
  /** A photo of the provider's own work (a public portfolio URL), shown in
   *  the oval at the top. Absent: the email simply opens on the headline. */
  photoUrl?: string | null;
}

/** What the CERVICED app gives a client, listed under every booking email.
 *  The website's Booked screen used to list the same; since 2026-12-02 the
 *  website doesn't mention the app at all (owner), so only the emails do. */
export const BOOKING_EMAIL_APP_BENEFITS = [
  'Ask Becca, your beauty assistant, anything',
  'Save your Beauty Profile so every provider knows your preferences',
  'Get Maintenance reminders when you’re due to rebook',
  'Be the first to know when your provider releases new slots',
  'Find inspiration and new providers on Explore',
] as const;

const LONG_DATE = /^(\w+),\s*(\d{1,2})\s+(\w+)/;

/** "Wednesday, 14 October 2026" → "Wed<br>14 Oct" for a date tile; any other
 *  shape is shown as it came. */
function dateTileHtml(date: string): string {
  const parts = date.match(LONG_DATE);
  return parts ? `${esc(parts[1].slice(0, 3))}<br />${esc(parts[2])} ${esc(parts[3].slice(0, 3))}` : esc(date);
}

/**
 * The When tile's words: day, date and time as one block, all the same size
 * (user, 2026-12-24: the 36px date over a 14px time didn't read as one
 * thing). 28px keeps "12:30pm" on one line in a half-width tile on a small
 * phone.
 */
function whenTileHtml(P: EmailPalette, date: string, time: string): string {
  return `
              <p style="font-family:${BODY};color:${P.text};font-size:28px;font-weight:700;letter-spacing:-0.6px;line-height:1.08;text-transform:lowercase;padding-top:8px;">${dateTileHtml(date)}<br />${esc(time)}</p>`;
}

export function bookingConfirmationEmail(params: BookingConfirmationParams) {
  const P = PLATINUM;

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
    : isUnpaid ? (params.addedByProvider ? 'Due at appointment' : 'Awaiting payment') : isDeposit ? 'Deposit paid' : 'Paid in full';
  const stateAmount = isHeld ? heldAmount : isUnpaid ? total : paidAmount;

  const cell = (text: string, opts: { right?: boolean; muted?: boolean; strong?: boolean; top?: boolean } = {}) =>
    `<td${opts.right ? ' align="right"' : ''} style="font-family:${BODY};font-size:13.5px;font-weight:${opts.strong ? 700 : 600};color:${opts.muted ? P.sub : P.text};padding:${opts.top ? '10px' : '4px'} 0 4px;${opts.top ? `border-top:1px solid ${P.border};` : ''}${opts.right ? 'white-space:nowrap;' : ''}">${text}</td>`;

  const line = (name: string, amount: number, muted: boolean, minus = false) => `
              <tr>${cell(esc(name), { muted })}${cell(`${minus ? '−' : ''}${gbp(amount)}`, { right: true, muted })}</tr>`;

  const payRow = (name: string, amount: number, strong: boolean) => `
              <tr>${cell(name, { muted: !strong, strong })}${cell(gbp(amount), { right: true, strong })}</tr>`;

  const promoDiscount = Math.max(0, params.promoDiscount ?? 0);
  const loyaltyDiscount = Math.max(0, params.loyaltyDiscount ?? 0);
  const lines =
    line(params.service, params.basePrice + promoDiscount + loyaltyDiscount, false) +
    params.addOns.map(a => line(`+ ${a.name}`, Number(a.price) || 0, true)).join('') +
    (promoDiscount > 0 ? line('Promo discount', promoDiscount, true, true) : '') +
    (loyaltyDiscount > 0 ? line('Loyalty card', loyaltyDiscount, true, true) : '') +
    (params.serviceCharge > 0 ? line('Cerviced platform fee', params.serviceCharge, true) : '');

  // The deposit, once paid, listed under Total with the payment — same as the
  // in-app receipt (calculateBookingPaymentBreakdown's depositPaid). It's part
  // of the price, so it never goes in the lines above Total.
  const depositPaid = isDeposit && !isUnpaid ? params.depositAmount : 0;

  const payRows = isHeld
    ? payRow('Held on your card', heldAmount, remaining <= 0) +
      (remaining > 0 ? payRow('Due at Appointment', remaining, true) : '')
    : (depositPaid > 0 ? payRow('Deposit paid', depositPaid, false) : '') +
      // Nothing goes through CERVICED for a booking the provider added, so a
      // "Paid £0.00" line would only read as a payment still owed to us.
      (params.addedByProvider && paidAmount === 0
        ? ''
        : payRow(depositPaid > 0 ? 'Paid (incl. fee)' : 'Paid', paidAmount, remaining <= 0)) +
      payRow('Due at Appointment', remaining, remaining > 0);

  const e = {
    providerName: esc(params.providerName),
    service: esc(params.service),
    date: esc(params.date),
    time: esc(params.time),
    location: esc(params.location),
    reference: esc(params.reference),
  };

  const weekday = esc(params.date.match(LONG_DATE)?.[1] ?? '');

  // The same words as the website's "Request sent" screen.
  const requestNote = params.isRequest
    ? (params.isOutOfHours
        ? `${e.providerName} will accept or decline your out-of-hours request.`
        : `${e.providerName} reviews every booking and will accept or decline it.`) +
      (isHeld ? ` ${gbp(heldAmount)} is held on your card, not taken. You’re only charged if it’s accepted.` : '') +
      ' We’ll email you again when it’s accepted.'
    : '';

  const signIn = params.clientEmail ? `Sign in with ${esc(params.clientEmail)}` : 'Sign in';
  const manage = params.manageUrl ? esc(params.manageUrl) : '';
  const hasAddress = params.location.trim() !== '' && params.location !== 'Shared before your appointment';

  const benefitRows = BOOKING_EMAIL_APP_BENEFITS.map((benefit) => `
                <tr><td style="font-family:${BODY};font-size:13px;font-weight:600;color:${P.text};line-height:1.5;padding-top:6px;">${esc(benefit)}</td></tr>`).join('');

  const receipt = `
              <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-top:6px;">${lines}
                <tr>${cell('Total', { strong: true, top: true })}${cell(gbp(total), { right: true, strong: true, top: true })}</tr>${payRows}
              </table>`;

  const html = letter(P, {
    preview: params.isRequest
      ? `${e.date} at ${e.time} · ${e.reference} · ${e.providerName} will accept or decline it.`
      : `${e.date} at ${e.time} · ${e.reference}`,
    reason: params.addedByProvider
      ? `You’re getting this because ${e.providerName} booked you in on CERVICED.`
      : 'You’re getting this because you booked on CERVICED.',
    content:
      (params.photoUrl ? heroOval(P, params.photoUrl) : '') +
      eyebrow(P, params.isRequest ? 'Request sent' : 'Booking confirmed') +
      headline(P, params.isRequest ? 'Your request is in' : weekday ? `See you ${weekday}` : 'See you soon') +
      standfirst(P, `${e.service} with ${e.providerName}`) +
      (requestNote ? lede(P, requestNote) : '') +
      tiles(P, [
        [
          { tone: 'key', label: params.isRequest ? 'You asked for' : 'When', html: whenTileHtml(P, params.date, params.time) },
          [
            { tone: 'mid', label: 'Where', html: tileText(P, e.location, true) + (hasAddress ? tileLink(P, esc(mapsUrl(params.location)), 'Open in Maps') : '') },
            { tone: 'soft', label: state, html: tileMid(P, gbp(stateAmount)) },
          ],
        ],
        [{ tone: 'white', label: `Your booking · ${e.reference}`, html: receipt }],
      ]) +
      (manage ? button(P, manage, 'Manage booking', true) : '') +
      (!params.isRequest ? whatHappensNext(P, e.providerName, params.whatNext) : '') +
      box(
        P,
        'The CERVICED app is coming soon',
        `We’ll email you when it’s ready. ${signIn} to see this booking, reschedule or cancel it, and message ${e.providerName}. ${untilAppLine(P, !!manage)}
                <span style="display:block;font-weight:700;padding-top:12px;">What you’ll get in the app</span>
                <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="margin-top:2px;">${benefitRows}
                </table>`,
      ),
  });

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
  const P = PLATINUM;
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
        (moneyLine ? lede(P, moneyLine) : '') +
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

/** Google's universal Maps link: opens the Maps app on a phone that has it,
 *  the website anywhere else. */
export function mapsUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

/** The emails still to come about a confirmed booking, so the client knows
 *  what to look out for. Every line is one we really send: the address
 *  (address_released), the day-before reminder (booking_reminder, 24h) and a
 *  cancellation by the provider (booking_cancelled). `providerName` is
 *  already escaped. */
function whatHappensNext(
  P: EmailPalette,
  providerName: string,
  next: BookingConfirmationParams['whatNext'],
): string {
  const lines = [
    next?.reminder ? 'We’ll email you a reminder the day before.' : null,
    next?.addressComing ? `${providerName}’s address comes by email before your appointment.` : null,
    `If ${providerName} has to cancel, we’ll email you straight away.`,
  ].filter((line): line is string => line !== null);
  return box(P, 'What happens next', lines.join('<br />'));
}

/** Until the app is out: what a client does to change or cancel. With the
 *  private link, Manage booking moves or cancels it on the website. */
function untilAppLine(P: EmailPalette, hasManageLink: boolean): string {
  const support = `<a href="mailto:${SUPPORT_ADDRESS}" style="color:${P.accent};text-decoration:underline;">${SUPPORT_ADDRESS}</a>`;
  return hasManageLink
    ? 'Until then, use Manage booking to see, move or cancel it.'
    : `Until then, to change or cancel, email ${support}.`;
}

/** Where an appointment is: the venue once it's shared, or the client's own
 *  address for a mobile provider. */
export type AppointmentWhere =
  | { kind: 'venue'; address: string }
  | { kind: 'mobile'; address: string | null }
  | { kind: 'not_yet' };

/** `providerName` is already escaped. */
function whereWords(providerName: string, where: AppointmentWhere): string {
  if (where.kind === 'venue') return esc(where.address);
  if (where.kind === 'not_yet') return 'Shared before your appointment';
  return where.address ? `${providerName} comes to you at ${esc(where.address)}` : `${providerName} comes to you`;
}

function manageInAppLine(P: EmailPalette, providerName: string, manageUrl?: string | null) {
  const line = after(P, `The CERVICED app is coming soon. You’ll see this booking, reschedule or cancel it, and message ${providerName} there. ${untilAppLine(P, !!manageUrl)}`);
  return manageUrl ? button(P, esc(manageUrl), 'Manage booking', true) + line : line;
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
  const P = PLATINUM;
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
        standfirst(
          P,
          group
            ? `${e.providerName} has shared the address for your ${params.groupCount} services, starting with ${e.service} on ${e.date} at ${e.time}.`
            : `${e.providerName} has shared the address for your ${e.service} on ${e.date} at ${e.time}.`,
        ) +
        bigType(P, e.address, undefined, 26) +
        (e.directions ? box(P, 'Directions', e.directions) : '') +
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
  const P = PLATINUM;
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
        standfirst(
          P,
          group
            ? `Your ${params.groupCount} services with ${e.providerName}, starting with ${e.service} on ${e.date} at ${e.time}, have been cancelled.`
            : `Your ${e.service} with ${e.providerName} on ${e.date} at ${e.time} has been cancelled.`,
        ) +
        rows(P, [
          ['Service', group ? `${e.service} and ${params.groupCount! - 1} more` : e.service],
          ['With', e.providerName],
          ['Was', `<s>${e.date} &middot; ${e.time}</s>`],
        ]) +
        lede(P, 'Any refund you’re due goes back to the card you paid with, and we’ll email you when it’s on its way.') +
        lede(P, `You can book another time with ${e.providerName} on their CERVICED page.`),
    }),
  };
}

/**
 * A reply about moving a booking, for a client who may not have the app: the
 * provider offered new times (they need to move it, or answered the client's
 * ask), turned the ask down, or the change lapsed unanswered. Sent from the
 * client's reschedule notifications by send-booking-update-email; the times
 * themselves are picked on Manage booking.
 */
export function rescheduleUpdateEmail(params: {
  kind: 'offered' | 'declined' | 'expired';
  providerName: string;
  service: string;
  /** The booking as it stands. */
  date: string;
  time: string;
  /** The provider's own note, as they wrote it. */
  note?: string | null;
  /** How long they have to pick, in words ("45 minutes"), for an offer. */
  replyWithin?: string | null;
  /** The provider asked to move it (rather than answering the client). */
  byProvider?: boolean;
  manageUrl?: string | null;
}) {
  const P = PLATINUM;
  const e = {
    providerName: esc(params.providerName),
    service: esc(params.service),
    date: esc(params.date),
    time: esc(params.time),
  };
  const manage = params.manageUrl ? esc(params.manageUrl) : '';
  const noteLine = params.note?.trim()
    ? lede(P, `Note from ${e.providerName}: ${esc(params.note.trim())}`)
    : '';
  const stands = rows(P, [
    ['Service', e.service],
    ['With', e.providerName],
    ['Booked for', `${e.date} &middot; ${e.time}`],
  ]);

  if (params.kind === 'offered') {
    const deadline = params.replyWithin
      ? ` You have ${esc(params.replyWithin)} to choose, or your booking stays as it is.`
      : ' If none of them work, your booking stays as it is.';
    return {
      subject: params.byProvider
        ? `${params.providerName} needs to move your ${params.service}`
        : `New times from ${params.providerName}`,
      html: letter(P, {
        preview: `Pick a new time for your ${e.service}.`,
        content:
          eyebrow(P, 'Moving your booking') +
          headline(P, 'Pick a new time') +
          standfirst(
            P,
            params.byProvider
              ? `${e.providerName} needs to move your ${e.service} and has offered new times.`
              : `${e.providerName} has offered new times for your ${e.service}.`,
          ) +
          stands +
          noteLine +
          lede(P, `Pick one on Manage booking.${deadline}`) +
          (manage ? button(P, manage, 'Pick a new time') : ''),
      }),
    };
  }

  const declined = params.kind === 'declined';
  return {
    subject: declined
      ? `${params.providerName} can’t move your ${params.service}`
      : `Your ${params.service} stays as it was`,
    html: letter(P, {
      preview: `Your ${e.service} stays on ${e.date} at ${e.time}.`,
      content:
        eyebrow(P, 'Moving your booking') +
        headline(P, 'Your booking stays as it was') +
        standfirst(
          P,
          declined
            ? `${e.providerName} can’t move your ${e.service}, so it stays on ${e.date} at ${e.time}.`
            : `The change to your ${e.service} wasn’t settled in time, so it stays on ${e.date} at ${e.time}.`,
        ) +
        stands +
        noteLine +
        (manage ? button(P, manage, 'Manage booking', true) : ''),
    }),
  };
}

/**
 * The booking has moved: the confirmation for its new time, laid out like the
 * one they got when they booked. Sent from the client's reschedule_confirmed
 * notification by send-booking-update-email, whoever asked for the move.
 */
export function bookingRescheduledEmail(params: {
  providerName: string;
  service: string;
  /** The new day and time, as the booking now stands. */
  date: string;
  time: string;
  /** What it moved from. */
  was: { date: string; time: string };
  reference: string;
  /** Where to go once it's shared; a mobile provider comes to the client. */
  where: AppointmentWhere;
  /** What's left to pay at the appointment. Null for services booked
   *  together, where this one booking's figure isn't the whole amount. */
  dueAtAppointment: number | null;
  /** More than one service moved together: the time is the first one's. */
  groupCount?: number;
  whatNext?: BookingConfirmationParams['whatNext'];
  manageUrl?: string | null;
  photoUrl?: string | null;
}) {
  const P = PLATINUM;
  const e = {
    providerName: esc(params.providerName),
    service: esc(params.service),
    date: esc(params.date),
    time: esc(params.time),
    reference: esc(params.reference),
  };
  const others = Math.max(0, (params.groupCount ?? 1) - 1);
  const service = others > 0 ? `${e.service} and ${others} more` : e.service;
  const due = params.dueAtAppointment;
  const whereTile: Tile = {
    tone: 'mid',
    label: 'Where',
    html: tileText(P, whereWords(e.providerName, params.where), true) +
      (params.where.kind === 'venue' ? tileLink(P, esc(mapsUrl(params.where.address)), 'Open in Maps') : ''),
  };
  return {
    subject: `Your booking has been rescheduled — ${params.service} with ${params.providerName}`,
    html: letter(P, {
      preview: `Here is your confirmation: ${e.date} at ${e.time} · ${e.reference}`,
      content:
        (params.photoUrl ? heroOval(P, params.photoUrl) : '') +
        eyebrow(P, 'Booking rescheduled') +
        headline(P, 'Your booking has been rescheduled') +
        standfirst(P, 'Here is your confirmation.') +
        tiles(P, [
          [
            { tone: 'key', label: 'New time', html: whenTileHtml(P, params.date, params.time) },
            due === null
              ? whereTile
              : [
                  whereTile,
                  due > 0
                    ? { tone: 'soft', label: 'Due at appointment', html: tileMid(P, gbp(due)) }
                    : { tone: 'soft', label: 'To pay', html: tileMid(P, 'Nothing') },
                ],
          ],
          [{
            tone: 'white',
            label: `Your booking · ${e.reference}`,
            html: tileText(P, `${service} with ${e.providerName}`, true) +
              tileText(P, `Was <s>${esc(params.was.date)} &middot; ${esc(params.was.time)}</s>`),
          }],
        ]) +
        (params.manageUrl ? button(P, esc(params.manageUrl), 'Manage booking', true) : '') +
        whatHappensNext(P, e.providerName, params.whatNext),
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
  const P = PLATINUM;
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
        standfirst(P, `${e.providerName} charged the ${e.feeLabel} you agreed to when you booked your ${e.service} on ${e.date}. It was taken from the card you paid with.`) +
        rows(P, [
          ['For', e.service],
          ['Booked for', e.date],
          ['Reference', e.reference],
          ['Amount', amount],
        ]) +
        box(P, 'Think it’s wrong?', `You can dispute it within 7 days. Until the CERVICED app is available, email <a href="mailto:${SUPPORT_ADDRESS}" style="color:${P.text};text-decoration:underline;">${SUPPORT_ADDRESS}</a> with your reference.`),
    }),
  };
}

export function refundEmail(params: {
  providerName: string;
  service: string;
  date: string;
  amount: number;
}) {
  const P = PLATINUM;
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
        bigType(P, amount, 'back to the card you paid with', 46, true) +
        rows(P, [
          ['For', e.service],
          ['With', e.providerName],
          ['Booked for', e.date],
          ['Shows in', '5–10 working days'],
        ]),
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
  const P = PLATINUM;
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
        eyebrow(P, `Info Pack · from ${e.providerName}`) +
        headline(P, e.title, false) +
        standfirst(P, `${e.providerName} sent you this for your ${e.service} on ${e.date} at ${e.time}.`) +
        lede(P, plainTextHtml(params.content)) +
        manageInAppLine(P, e.providerName, params.manageUrl),
    }),
  };
}

/**
 * The provider has a form for them to fill in. The button opens it on the
 * booking page (manage-booking), so nobody needs the app. The form's name and
 * questions stay out of the email: they can say something about health.
 */
export function formToFillInEmail(params: {
  providerName: string;
  service: string;
  date: string;
  time: string;
  /** More than one form is waiting on this booking. */
  formCount?: number;
  /** "Tuesday, 5 January 2027 at 2:30pm", when the provider set a deadline
   *  that's still ahead. */
  dueBy?: string | null;
  formUrl: string;
}) {
  const P = PLATINUM;
  const e = {
    providerName: esc(params.providerName),
    service: esc(params.service),
    date: esc(params.date),
    time: esc(params.time),
  };
  const count = Math.max(1, params.formCount ?? 1);
  const many = count > 1;
  return {
    subject: many
      ? `${count} forms from ${params.providerName} for your ${params.service}`
      : `A form from ${params.providerName} for your ${params.service}`,
    html: letter(P, {
      preview: `${e.providerName} needs ${many ? 'these' : 'this'} before your appointment.`,
      content:
        eyebrow(P, 'Before your appointment') +
        headline(P, many ? 'Your forms to fill in' : 'Your form to fill in') +
        lede(P, `${e.providerName} requires ${many ? `these ${count} forms` : 'this form'} to be filled in before your appointment on ${e.date} at ${e.time}.`) +
        (params.dueBy ? lede(P, `Please fill ${many ? 'them' : 'it'} in by ${esc(params.dueBy)}.`) : '') +
        button(P, esc(params.formUrl), many ? 'Fill in your forms' : 'Fill in your form'),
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
  where: AppointmentWhere;
  /** What's left to pay at the appointment, if anything. */
  dueAtAppointment: number;
  /** The provider's own instructions for this booking, if they wrote any. */
  instructions?: string | null;
  /** The booking's private www.cerviced.co/booking link, when there is one. */
  manageUrl?: string | null;
}) {
  const P = PLATINUM;
  const e = {
    providerName: esc(params.providerName),
    service: esc(params.service),
    date: esc(params.date),
    time: esc(params.time),
  };
  const when = params.daysAhead === 1 ? 'tomorrow' : `in ${params.daysAhead} days`;
  const whenTitle = params.daysAhead === 1 ? 'Tomorrow' : `In ${params.daysAhead} days`;
  const where = params.where;
  const whereHtml = whereWords(e.providerName, where);
  const instructions = params.instructions?.trim().replace(/\s+/g, ' ');
  const due = params.dueAtAppointment > 0;
  return {
    subject: `${whenTitle}: ${params.service} with ${params.providerName} at ${params.time}`,
    html: letter(P, {
      preview: `${e.service} with ${e.providerName} ${when} at ${e.time}.`,
      content:
        eyebrow(P, 'Appointment reminder') +
        headline(P, `See you ${when}`) +
        standfirst(P, `${e.service} with ${e.providerName}`) +
        tiles(P, [
          [{ tone: 'key', label: when, html: tileBig(P, e.time) + tileText(P, e.date) }],
          [
            { tone: 'soft', label: 'Where', html: tileText(P, whereHtml, true) + (where.kind === 'venue' ? tileLink(P, esc(mapsUrl(where.address)), 'Open in Maps') : '') },
            due
              ? { tone: 'mid', label: 'Due at appointment', html: tileMid(P, gbp(params.dueAtAppointment)) }
              : { tone: 'mid', label: 'To pay', html: tileMid(P, 'Nothing') + tileText(P, 'You’re all paid up.') },
          ],
          [{ tone: 'white', label: 'Before you go', html: tileText(P, instructions ? esc(instructions) : `Please read ${e.providerName}’s policies before your appointment.`) }],
        ]) +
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
  const P = PLATINUM;
  const held = params.heldPence && params.heldPence > 0 ? `£${(params.heldPence / 100).toFixed(2)}` : null;
  const e = {
    clientName: esc(params.clientName),
    service: esc(params.service),
    date: esc(params.date),
    time: esc(params.time),
    reason: esc(params.reason),
  };
  return {
    subject: `Refund requested — ${params.service} with ${params.clientName}`,
    html: letter(P, {
      preview: `${e.clientName} has asked for a refund on ${e.service} (${e.date}).`,
      content:
        eyebrow(P, 'Refund requested') +
        headline(P, `${e.clientName} has asked for a refund`, false) +
        standfirst(P, 'Read their note in the CERVICED app, then either refund it or pass it to Cerviced to review.') +
        rows(P, [
          ['Reason', e.reason],
          ['Service', e.service],
          ['When', `${e.date} &middot; ${e.time}`],
        ]) +
        box(
          P,
          'Reply within 3 days',
          "Nothing has been refunded yet. If you don't reply within 3 days, it goes to Cerviced to review. If you pass it to Cerviced, tell us why and we'll review it against your policy." +
            (held ? ` Your ${held} for this booking is on hold until it's settled.` : ''),
        ) +
        button(P, OPEN_APP_HOME, 'Open CERVICED') +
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
  const P = PLATINUM;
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
        headline(P, esc(params.reporter), false) +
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
  const P = PLATINUM;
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
        headline(P, esc(name), false) +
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
  const P = PLATINUM;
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
        note(P, `<strong>What happens next:</strong> ${esc(params.nextStep)}`),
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
  const P = PLATINUM;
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
        headline(P, esc(params.title), false) +
        panel(
          P,
          'What we know',
          `
        <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0">${internalRows(P, rows)}
        </table>`,
          18,
        ) +
        note(P, `<strong>What to do:</strong> ${esc(params.nextStep)}`),
    }),
  };
}

export function moneySummaryEmail(params: {
  failed: MoneySummaryLine[];
  owed: MoneySummaryLine[];
  refunds: MoneySummaryLine[];
  unsentRefunds: MoneySummaryLine[];
}) {
  const P = PLATINUM;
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
        note(P, 'Open Money (admin) in your settings in the CERVICED app to deal with these.'),
    }),
  };
}

// ---------------------------------------------------------------------------
// General welcome — the brand email
// ---------------------------------------------------------------------------
// Everything above is transactional: it confirms a thing that just happened.
// This one says what CERVICED *is* and what it offers, to someone who may have
// only just heard of it, and covers both hats on purpose: a general welcome
// that only described booking would be selling half the product. Since
// 2026-12-02 it's on the same platinum shell as everything else, opening on
// the three ovals like the client welcome.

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

/**
 * The general brand welcome. Sent from Dev Settings only for now: when to send
 * it to real people is still an open product decision.
 *
 * `images` is optional and every slot degrades to simply not being there. Pass
 * hosted URLs in our public storage — anything else isn't shown.
 */
export function generalWelcomeEmail(params: {
  name?: string;
  images?: { hero?: string; provider?: string; grid?: { url: string; label: string }[] };
} = {}) {
  const first = firstNameOf(params.name);
  const P = PLATINUM;
  const img = { ...BRAND_PHOTOS, ...(params.images ?? {}) };
  const grid = img.grid ?? [];
  const trio: [string, string, string] | null =
    img.hero && grid.length >= 2 ? [grid[0].url, img.hero, grid[1].url] : null;
  return {
    subject: 'Welcome to CERVICED — beauty at your fingertips',
    html: letter(P, {
      preview: 'Find, book and keep the beauty professionals worth going back to — or run your own business on it.',
      content:
        (trio ? ovalTrio(P, trio) : '') +
        eyebrow(P, first ? `Welcome, ${esc(first)}` : 'Welcome') +
        headline(P, 'Beauty at your fingertips') +
        standfirst(P, 'CERVICED is where you find, book and keep the beauty professionals worth going back to — hair, nails, lashes, brows, makeup and skin, all in one place.') +
        button(P, OPEN_APP_HOME, 'Explore CERVICED') +

        eyebrow(P, 'For booking') +
        headline(P, 'Find someone brilliant, then keep them') +
        tiles(P, [
          [
            { tone: 'key', label: 'Discover', html: tileText(P, 'Search by service, area and availability, and see who can fit you in.') },
            { tone: 'mid', label: 'Real work', html: tileText(P, 'Every provider has a portfolio of what they’ve actually done.') },
          ],
          [
            { tone: 'soft', label: 'Book &amp; manage', html: tileText(P, 'Book, reschedule or cancel in the app. Your provider is told either way.') },
            { tone: 'white', label: 'Your people', html: tileText(P, 'Save the ones you love and rebook them in a couple of taps.') },
          ],
        ]) +

        (img.provider ? heroOval(P, img.provider) : '') +
        eyebrow(P, 'For working') +
        headline(P, 'Or run your whole business on it') +
        lede(P, 'CERVICED is both sides of the chair. If you take clients yourself, your profile, portfolio, prices, diary and bookings all live here, and you can wear both hats on one account.') +
        rows(P, [
          ['Your profile', 'Logo, portfolio, services and prices'],
          ['Your diary', 'Your hours and notice, bookings straight in'],
          ['Your terms', 'Deposits and policies, applied at booking'],
        ]) +
        button(P, OPEN_APP_PROFILE, 'Become a provider', true),
    }),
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
  const P = PLATINUM;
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
        standfirst(
          P,
          `${e.providerName} tried to charge the ${e.feeLabel} you agreed to when you booked ${e.service}, but your bank declined it or needs you to approve it. Nothing has been taken.`,
        ) +
        tiles(P, [
          [
            { tone: 'key', label: 'To pay', html: tileMid(P, e.amount) + tileText(P, e.feeLabel) },
            { tone: 'mid', label: 'Pay by', html: tileMid(P, e.payBy) },
          ],
          [{
            tone: 'white',
            label: 'Good to know',
            html: tileText(
              P,
              `You can pay below, or from the booking in the CERVICED app.${params.willRetry ? ' We may also try your saved card again up to three times before then; you will only ever pay the fee once.' : ''} If you think the fee is wrong, contact ${e.providerName} in the app.`,
            ),
          }],
        ]) +
        button(P, esc(params.payUrl), `Pay ${e.amount}`) +
        appHint(P),
    }),
  };
}

// ---------------------------------------------------------------------------
// The Weekly
// ---------------------------------------------------------------------------
// The once-a-week client email (owner, 2026-12-30: design A, "black edition"
// in the app's email look). An admin picks the looks and new artists in Admin
// → The Weekly; the "you're due" and "free this week" parts are the reader's
// own, and either is left out when there's nothing to show. See
// LEGAL-COMPLIANCE-NOTES §35 before changing who it goes to or what it uses.

const PAGE_URL = 'https://www.cerviced.co/@';

export interface TheWeeklyLook {
  imageUrl: string;
  caption: string | null;
  providerName: string;
  slug: string;
}
export interface TheWeeklyArtist {
  name: string;
  slug: string;
  logoUrl: string | null;
  area: string | null;
}
export interface TheWeeklyFree {
  providerName: string;
  slug: string;
  /** Already worded, e.g. "thu 2:30". */
  times: string[];
}
export interface TheWeeklyDue {
  title: string;
  providerName: string | null;
  /** Already worded, e.g. "9 jan". */
  dueOn: string;
}

/** A small lowercase label over a section, left-aligned. */
function sectionLabel(P: EmailPalette, label: string) {
  return `
      <p style="font-family:${BODY};color:${P.sub};font-size:10.5px;font-weight:700;letter-spacing:2.2px;text-transform:lowercase;line-height:1.4;padding:30px 2px 10px;">${label}</p>`;
}

/** A rectangular photo with soft corners, cropped to size, or '' if it can't load here. */
function photo(url: string, width: number, height: number, radius: number) {
  const src = croppedImage(url, width, height);
  if (!src) return '';
  return `<img src="${esc(src)}" alt="" width="${width}" style="display:block;width:100%;max-width:${width}px;height:auto;border-radius:${radius}px;border:0;" />`;
}

function pageUrl(slug: string): string {
  return `${PAGE_URL}${encodeURIComponent(slug)}`;
}

export function theWeeklyEmail(params: {
  /** e.g. "4 jan". */
  dateLabel: string;
  hero: TheWeeklyLook;
  looks: TheWeeklyLook[];
  due: TheWeeklyDue | null;
  free: TheWeeklyFree[];
  newArtists: TheWeeklyArtist[];
}) {
  const P = PLATINUM;
  const hero = params.hero;
  const heroPhoto = photo(hero.imageUrl, 408, 480, 22);
  const heroLine = hero.caption?.trim()
    ? `${esc(hero.caption.trim())}, by ${esc(hero.providerName)}.`
    : `By ${esc(hero.providerName)}.`;

  const looks = params.looks
    .map((l) => ({ l, img: photo(l.imageUrl, 128, 170, 14) }))
    .filter((x) => x.img)
    .slice(0, 3);
  const looksHtml = looks.length
    ? sectionLabel(P, 'three more to save') + `
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="table-layout:fixed;"><tr>${looks
        .map(({ l, img }, i) => `${i > 0 ? '<td width="8" style="font-size:0;line-height:0;">&nbsp;</td>' : ''}
        <td valign="top" width="${Math.floor(100 / looks.length)}%"><a href="${pageUrl(l.slug)}" style="text-decoration:none;">${img}</a>
          <p style="font-family:${BODY};color:${P.text};font-size:12px;font-weight:700;line-height:1.4;padding-top:7px;">${esc(l.providerName)}</p>
        </td>`)
        .join('')}
      </tr></table>`
    : '';

  const due = params.due;
  const dueHtml = due
    ? tiles(P, [[{
        tone: 'key',
        label: "you're due",
        html:
          tileMid(P, 'same time next month?') +
          tileText(P, `Your ${esc(due.title.toLowerCase())}${due.providerName ? ` with ${esc(due.providerName)}` : ''} is due around ${esc(due.dueOn)}.`) +
          tileLink(P, OPEN_APP_HOME, 'book again'),
      }]])
    : '';

  const freeHtml = params.free.length
    ? sectionLabel(P, 'free this week') + `
      <table role="presentation" width="100%" border="0" cellpadding="0" cellspacing="0" style="border-top:1px solid ${P.border};">${params.free
        .slice(0, 3)
        .map((f) => `
        <tr>
          <td valign="top" style="border-bottom:1px solid ${P.border};padding:12px 10px 12px 0;"><a href="${pageUrl(f.slug)}" style="font-family:${BODY};color:${P.text};font-size:14px;font-weight:700;text-decoration:none;line-height:1.45;">${esc(f.providerName)}</a></td>
          <td valign="top" align="right" style="border-bottom:1px solid ${P.border};padding:12px 0;font-family:${BODY};color:${P.body};font-size:13px;font-weight:600;line-height:1.45;">${f.times.slice(0, 3).map(esc).join(' &middot; ')}</td>
        </tr>`)
        .join('')}
      </table>`
    : '';

  const artists = params.newArtists.slice(0, 2);
  const newHtml = artists.length
    ? sectionLabel(P, 'new on cerviced') + tiles(P, [artists.map((a) => ({
        tone: 'soft' as const,
        label: a.area ? esc(a.area.toLowerCase()) : 'new',
        html:
          (a.logoUrl && ovalPhoto(a.logoUrl, 64, 64, true) ? `
              <div style="padding-top:10px;">${ovalPhoto(a.logoUrl, 64, 64, true)}</div>` : '') +
          tileText(P, esc(a.name), true) +
          tileLink(P, pageUrl(a.slug), `cerviced.co/@${esc(a.slug)}`),
      }))])
    : '';

  return {
    subject: 'The Weekly: the look of the week',
    html: letter(P, {
      preview: 'The look of the week, and who does it.',
      reason: "You're getting The Weekly because it's on in your CERVICED notification settings. Switch it off there any time.",
      content:
        eyebrow(P, `the weekly &middot; ${esc(params.dateLabel)}`) +
        (heroPhoto ? `
      <div style="padding-top:18px;"><a href="${pageUrl(hero.slug)}" style="text-decoration:none;">${heroPhoto}</a></div>` : '') +
        headline(P, 'The look of the week') +
        standfirst(P, heroLine) +
        button(P, pageUrl(hero.slug), 'see the look') +
        looksHtml +
        dueHtml +
        freeHtml +
        newHtml,
    }),
  };
}
