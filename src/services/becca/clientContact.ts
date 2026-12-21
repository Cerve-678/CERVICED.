import { validateEmail, validatePhone } from "../../utils/validation";

const prefix = /^(?:hey becca[, ]+|becca[, ]+)?(?:(?:can|could|would) you |how (?:do|can) i )?(?:please )?(?:(?:add|save|create|register) (?:me )?(?:(?:a|my) )?(?:new )?|new )(?:client|cleint|customer)\b(?: (?:called|named))?[\s,:-]*/i;

export function isContactRequest(message: string, previous?: string) {
  const input = message.trim();
  if (prefix.test(input)) return !/^(?:to |for )?(?:an? |my )?(?:appointment|booking|diary|calendar|waitlist)\b/i.test(input.replace(prefix, ""));
  return previous === "pv.add_client" && input.includes("@");
}

export function parseClientContact(message: string) {
  const input = message.trim().replace(prefix, "");
  const email = input.match(/[^\s,;<>@]+@[^\s,;<>@]+/)?.[0];
  if (!email || !validateEmail(email) || email.length > 254) return null;
  const rest = input.replace(email, " ");
  const phone = rest.match(/\+?\d[\d ()-]*\d/)?.[0];
  if (!phone || validatePhone(phone) || phone.length > 32 || phone.replace(/\D/g, "").length > 15) return null;
  const name = rest.replace(phone, " ").replace(/\b(?:name|email|mobile|phone)\s*:/gi, " ")
    .replace(/[,;\s]+/g, " ").trim();
  if (!/^\p{L}[\p{L}\p{M} .’'-]{0,119}$/u.test(name)) return null;
  return { name, email: email.toLowerCase(), phone };
}
