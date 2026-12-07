// The one way an edge function reports a failure. It always writes the line
// to the function log, exactly as console.error did, and, once
// serveWithReporting has wired Sentry, sends it there too, so a failure
// reaches someone instead of sitting in a log nobody reads. Same shape as the
// app's logger.reportError → src/lib/sentry.ts.
//
// This file imports nothing from Sentry on purpose: the shared money helpers
// call reportError and are also loaded by Jest and node:test, which can't load
// an npm: specifier. The Sentry SDK is only ever imported by
// serveWithReporting.ts, which only an index.ts imports.

type FailureReporter = (message: string, detail: unknown) => void;

let reporter: FailureReporter | null = null;
let flush: (() => Promise<unknown>) | null = null;
let unsent = 0;

/** Wire the external reporter. Only serveWithReporting.ts calls this. */
export function setFailureReporter(report: FailureReporter | null, flushReporter: (() => Promise<unknown>) | null): void {
  reporter = report;
  flush = flushReporter;
}

/**
 * Report a failure: `message` says what didn't happen and where ("[booking-fee]
 * charged pi_… but could not record fee …"), `detail` is the error itself when
 * there is one. Never throws: a report that can't be sent must not undo or
 * block the work that prompted it.
 */
export function reportError(message: string, detail?: unknown): void {
  if (detail === undefined) console.error(message);
  else console.error(message, detail);
  if (!reporter) return;
  try {
    reporter(message, detail);
    unsent += 1;
  } catch {
    // Reporting must never take the function down.
  }
}

/** Wait (briefly) for anything reported so far to reach Sentry. */
export async function flushReports(): Promise<void> {
  if (!flush || unsent === 0) return;
  unsent = 0;
  try {
    await flush();
  } catch {
    // Nothing more to do: the line is already in the function log.
  }
}
