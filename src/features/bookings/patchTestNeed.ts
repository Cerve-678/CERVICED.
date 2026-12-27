/** What decides whether a booking shows "Patch test needed" in its To do. */
export interface PatchTestFacts {
  /** services.patch_test_required: what the menu shows as "Patch test
   *  required before this treatment". */
  serviceRequiresPatchTest: boolean;
  /** providers.patch_test_policy, the provider's general rule. */
  providerPolicy: "always" | "new_clients" | "optional" | "not_needed" | null;
  /** The client finished a visit with this provider before this booking. */
  hasEarlierCompletedVisit: boolean;
}

/**
 * Whether the booking's To do asks for a patch test. It follows the
 * treatment, as the menu does; the one exception is a provider who asks new
 * clients only, for a client who has been before.
 */
export function patchTestNeeded(facts: PatchTestFacts): boolean {
  if (!facts.serviceRequiresPatchTest) return false;
  return !(facts.providerPolicy === "new_clients" && facts.hasEarlierCompletedVisit);
}
