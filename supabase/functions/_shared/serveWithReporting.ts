// Every edge function serves through this instead of Deno.serve, so that:
//   1. anything reportError() records goes to Sentry as well as the log, when
//      the SENTRY_DSN secret is set (unset: log only, exactly as before);
//   2. an error the handler didn't catch is reported and becomes a plain 500,
//      rather than a crash only the runtime log saw;
//   3. reports are flushed after each request, while the instance is still
//      alive to send them.
// src/tests/edgeFunctionErrorReporting.test.ts checks every function uses it.
//
// Privacy (health-adjacent app, see App.tsx's Sentry.init): no default
// integrations, no request or user data, no breadcrumbs, and every string
// scrubbed of emails, phone numbers and postcodes before it leaves
// (scrubPii.ts). One instance serves many people's requests, so nothing is
// kept on a shared scope between them.

import * as Sentry from 'npm:@sentry/deno@11.24.0';
import { flushReports, reportError, setFailureReporter } from './reportError.ts';
import { describeFailure, scrubEvent } from './scrubPii.ts';

declare const EdgeRuntime: { waitUntil(work: Promise<unknown>): void } | undefined;

const FLUSH_TIMEOUT_MS = 2000;

let wired = false;

function wireSentry(functionName: string): void {
  if (wired) return;
  wired = true;
  const dsn = Deno.env.get('SENTRY_DSN');
  if (!dsn) return;
  try {
    Sentry.init({
      dsn,
      defaultIntegrations: false,
      sendDefaultPii: false,
      tracesSampleRate: 0,
      // Off, and not only for privacy: with client reports on, init starts a
      // timer and hands it to Deno.unrefTimer, which Supabase's runtime
      // rejects ("TypeError: expected f64"), so Sentry never started.
      sendClientReports: false,
      environment: 'production',
      initialScope: {
        tags: {
          runtime: 'edge',
          function: functionName,
          region: Deno.env.get('SB_REGION') ?? 'unknown',
        },
      },
      beforeSend: (event) => scrubEvent(event),
      beforeBreadcrumb: () => null,
    });
  } catch (err) {
    console.error(`[${functionName}] Sentry could not start, failures go to the log only: ${String(err)}`);
    return;
  }
  setFailureReporter(
    (message, detail) => {
      if (detail instanceof Error) {
        Sentry.captureException(detail, { extra: { where: message } });
      } else {
        const text = detail === undefined ? message : `${message} ${describeFailure(detail)}`;
        Sentry.captureException(new Error(text));
      }
    },
    () => Sentry.flush(FLUSH_TIMEOUT_MS),
  );
}

function sendReportsInBackground(): void {
  const work = flushReports();
  if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime?.waitUntil) EdgeRuntime.waitUntil(work);
}

export function serveWithReporting(
  functionName: string,
  handler: (req: Request) => Response | Promise<Response>,
): void {
  wireSentry(functionName);
  Deno.serve(async (req: Request) => {
    try {
      return await handler(req);
    } catch (err) {
      reportError(`[${functionName}] unhandled`, err);
      return new Response(JSON.stringify({ error: 'Something went wrong' }), {
        status: 500,
        headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' },
      });
    } finally {
      sendReportsInBackground();
    }
  });
}
