import { supabase } from "../../lib/supabase";
import type { ClienteleMember } from "../../types/database";
import { getProviderClientele } from "./services";

export type ClientContact = { name: string; email: string; phone: string };

function bookedEmails(members: ClienteleMember[]) {
  return new Set(members.map(member => member.customer_email?.trim().toLowerCase()));
}

// Once booked, show the account card only. Never use an email match to grant
// access to an account or to send messages.
export async function getUnbookedContacts(providerId: string, members: ClienteleMember[]) {
  const { data, error } = await supabase.from("provider_client_contacts")
    .select("name,email,phone").eq("provider_id", providerId).order("name").order("email");
  if (error) throw error;
  const booked = bookedEmails(members);
  return data.filter(contact => !booked.has(contact.email));
}

export async function addClientContact(providerId: string, contact: ClientContact) {
  if (bookedEmails(await getProviderClientele()).has(contact.email)) return false;
  const { error } = await supabase.from("provider_client_contacts")
    .insert({ provider_id: providerId, ...contact });
  if (error?.code === "23505") return false;
  if (error) throw error;
  return true;
}

export async function removeClientContact(providerId: string, email: string) {
  const { error } = await supabase.from("provider_client_contacts")
    .delete().eq("provider_id", providerId).eq("email", email);
  if (error) throw error;
}
