# CERVICED — Engineering Standards

Read this at the start of every session. It's the standing bar for how work gets
done in this repo — security, scalability, and functionality — not a description
of what the app does (see `APP_STATE.md` for that — a living doc, kept current,
not a one-time snapshot; verify anything load-bearing against actual code
regardless) and not a log of ongoing work (see the auto-memory `MEMORY.md`,
which tracks facts, bugs, and decisions over time).

CERVICED is a two-sided beauty & wellness marketplace (React Native/Expo +
TypeScript, Supabase backend), UK-based (£ pricing), connecting clients with
independent providers. Some data is health-adjacent (patch-test requirements,
pregnancy-safety flags, contraindications, aftercare notes) — treat it with the
same care as any sensitive personal data, not just as ordinary product copy.

## Finding your way around: query the code graph first

A code knowledge graph of the repo lives in `graphify-out/` (graph.json,
GRAPH_REPORT.md). For "where is X", "what calls X" or "how do A and B
connect", ask it **before** grepping or opening files. Then read only the
files and lines it points to. One query costs about 2k tokens and saves
re-finding things that are already known.

```
graphify query "<plain question>"      # add --budget N if it says TRUNCATED
graphify explain "getProviders()"      # callers/imports of one symbol; functions need ()
graphify path "getProviders()" "searchProviders()"   # how two things connect
```

If a name matches several nodes ("Ambiguous"), it lists their files. Re-ask
with a more specific name.

- It refreshes itself at session start (a SessionStart hook in the
  gitignored `.claude/settings.local.json`). After pulling or merging
  mid-session, run `graphify update .` (code only, a few seconds).
- It's local to the main folder: `graphify-out/` is in `.git/info/exclude`,
  so a worktree or fresh clone doesn't have it. From a worktree, run
  queries from the main folder, or fall back to grep.
- Fall back to grep for what it misses. Functions defined inline inside a
  component or context (e.g. `createBookingsFromCart` in the cart/booking
  contexts) aren't nodes.
- Don't run the full `/graphify .` docs pass without asking. It starts
  about a dozen parallel agents; the code-only `update` is all that's
  needed day to day.

## Specialist agents

This repo has domain-specific subagents (`.claude/agents/`) — reach for them
instead of re-deriving their knowledge from scratch:

- **`cerviced-app-knowledge`** — general orientation: "what's going on,"
  "where does X live," "what's the current state of Y." The right first stop
  when picking work back up after time away, or when a question spans more
  than one area below. It reconciles memory/docs against the actual current
  code and git state rather than trusting any one source.
- **`cerviced-booking-domain`** — booking/notification internals: status
  mapping, DB-trigger-owned notifications, dual provider-name sources,
  reschedule RPCs, permissive RLS on `bookings`.
- **`cerviced-becca-intelligence`** — Becca's capability registry, entity
  resolver, and confidence/fallback behaviour (`src/services/becca/`), plus
  the staged path to a real LLM. Use it for anything Becca can understand,
  answer, or route to, and before wiring a model in — the registry is
  deliberately shaped as the LLM's tool schema, so `matcher.ts` is the only
  file a model should replace. See `BECCA_CAPABILITIES.md`.
- **`cerviced-legal-flagger`** — flags (never drafts) legal-adjacent gaps
  when a change touches Terms & Conditions, Privacy Policy, refunds, age
  limits, or payment handling.
- **`cerviced-scalability-review`** — reviews a diff against the Scalability
  patterns below (unbounded queries, N+1 loops, unmemoized context, unstable
  list keys, image flicker).
- **`cerviced-security-review`** — reviews a diff against the Security rules
  below (Supabase access boundary, `has_gone_live` gating, private-field
  leakage, payment handling).
- **`cerviced-security-audit`** — comprehensive whole-app security audit
  beyond the rules already documented below: plaintext data exposure
  (on-device storage, logs, transit), RLS coverage across every table (with
  the past `users_public_profile_read` PII leak as the regression to guard
  against), session/token storage, secrets hygiene, payment/PCI scope, edge
  function auth, and mobile-specific hardening. Use for pre-launch or
  periodic audits, not single-diff review.
- **`cerviced-engineering-lead`** — audits organization/architecture health:
  folder placement, competing/duplicate systems (theme, payment), doc sprawl,
  dead code and deprecated aliases, naming hygiene. Use it for a program-
  management-style pass across a change or the whole repo — it's the "does
  this stay manageable at scale" lens, distinct from the security/scalability
  agents' correctness/performance lenses.
- **`cerviced-feature-coherence`** — finds features that don't talk to
  each other: copy that asserts an event nothing actually causes, a setting
  only some of the paths it implies actually read, one concept split across
  two screens as two contradictable settings, or two features each assuming
  the other covers a case. One level up from
  `cerviced-detail-consistency-audit`'s value-level bugs — here every piece
  is individually correct and the wiring between them is what's missing.
  Reach for it when a feature spans two screens or hats, and before adding
  any notification or new user-facing setting.
- **`cerviced-design-review`** — checks a screen/component against
  `DESIGN_SYSTEM.md`'s actual documented conventions (exact palette hex
  values, mandatory `ThemedBackground` wrapper, accent color, typography,
  haptics, `activeOpacity`). The detailed screen-level branding lens,
  distinct from `cerviced-engineering-lead`'s architectural-level flag that
  two theme systems exist at all.
- **`cerviced-migration-drift`** — reconciles `supabase/*.sql` files against
  the actual live schema (via the Supabase MCP tools) to find drift: a file
  that's stale vs. what's live, a fix applied live but never written back,
  or a fix file that exists but isn't wired into `RUN_ALL_MIGRATIONS.sql`.
  Use before trusting any `supabase/*.sql` file as ground truth.

## Marketing department

Marketing, brand, and social work has its own small team. Start with the
**`/head-of-marketing`** command: it writes the brief, sends the work to the
specialists one at a time, and signs off on what comes back. The command and
agents are local files under the git-ignored `.claude/`, like the agents
above.

- **`cerviced-trend-scout`** — researches Pinterest and TikTok in the shared
  Playwright browser: what makes brands stand out, what people search and
  comment, and what other industries do that beauty could borrow. Reports
  with links to `docs/marketing/research/`.
- **`cerviced-creative-director`** — the look: concepts, mood boards, shot
  lists, and pin, carousel, and TikTok designs, in Canva when the connector is
  available and as local HTML mockups otherwise.
- **`cerviced-content-producer`** — TikTok scripts, search-ready pin copy,
  captions, and the content calendar, in the brand voice.

All of them read `.agents/product-marketing.md` (positioning, audiences,
voice, claims) and `.agents/brand.md` (the A + C world, palette, type,
imagery). The `marketing-skills` plugin (coreyhaines31/marketingskills) reads
the same two files. The department drafts and plans only. It never posts,
follows, comments, messages, or spends; the user publishes.

## Autonomous workforce

Project-local Codex roles live in `.codex/agents/`. For sustained or
multi-agent work, start with `cerviced-workforce-director`, which selects one
ready ticket from `docs/operations/agent-backlog.md`, delegates it to the
owning department, and records the evidence needed for review. The operating
model, ownership boundaries, and unattended-work limits are in
`docs/operations/agent-workflow.md`.

The workforce may investigate, implement, test, and make scoped local commits
on its assigned branch. It must stop for user direction before production
migrations, releases/submissions, irreversible data changes, new paid-service
costs, or product/legal decisions about money, refunds, age, privacy, and
terms. Do not have multiple agents edit the same feature or migration.

---

## Security

- The database layer is the **only** code allowed to import the Supabase
  client and call `.from()`: the topic files in `src/services/database/`
  (`bookings.ts`, `providers.ts`, `checkout.ts`, …), re-exported through
  `src/services/databaseService.ts`. Screens/components/other services import
  functions from `databaseService` only — never from `database/*` directly,
  and never call Supabase anywhere else. New queries go in the topic file
  that owns that table; `src/tests/screenSupabaseBoundaryArchitecture.test.ts`
  enforces the boundary.
- Every client-facing provider query **must** filter `has_gone_live = true`
  (and typically `is_active = true`). The exceptions are a provider reading
  their own record, and the unclaimed directory listings Search shows as
  "Not on CERVICED yet" (`getDirectoryListings`, scoped by `is_claimed =
  false`; they can never go live) — comment the exception inline when you
  write one.
- Never send a provider's private fields (full street address, anything in
  `provider_private_details`) to a client-facing query or screen. Address
  release is policy-gated server-side (`client_bookings` view) — the app is
  not the enforcement point, the DB is.
- RLS has no DELETE policy on `bookings`/`notifications` — a client-side
  delete is a silent no-op, not an error. Use a SECURITY DEFINER RPC.
- Database-layer functions throw on error — never swallow errors or
  quietly return null/empty on failure. Callers decide how to degrade.
- All parameters and return types are explicitly typed — no `any` in new
  service code.
- Never build a feature that has the app itself collect, store, verify, or
  attest to an in-person/off-app payment between a client and provider (e.g.
  a deposit's remaining balance). If it isn't money moving through the app's
  own payment processor, the app has no business tracking its status —
  that's a liability boundary the product has deliberately drawn (see the
  Terms & Conditions "Deposits & Remaining Balances" clause, and the
  removed "mark balance collected" feature).
- `docs/PAYMENTS_AND_LOGIC.md` is the single description of how money moves
  (fees, holds, payouts, refunds, disputes, late/no-show fees). Any change to
  money logic updates it in the same change, including what is live vs only
  on a branch.
- A client booking is made only by paying for it: `prepare_checkout` holds
  the times, and Stripe (`create-payment-intent` → `finalize-payment-intent`)
  turns them into bookings. Card details only ever go to Stripe's own sheet.
  The old practice card form and the hold/claim RPCs that let the app book
  without a payment were removed on 2026-11-26 — don't reintroduce a route
  that creates a client booking without a payment.

## Scalability

Patterns to default to, not exceptions to reach for only when something is
visibly slow:

- **No unbounded list queries.** Every provider/booking/search list query
  should have a `.limit()`. `getProviders`/`searchProviders` default to a
  200-row cap (`DEFAULT_PROVIDER_QUERY_LIMIT` in `database/providers.ts`) —
  match that pattern for new list queries instead of fetching a whole table.
- **No N+1 loops.** If you're about to `await` a per-row Supabase call inside
  a `for`/`.forEach`/`.map(async ...)` over a list you already have, batch it
  into one `.in('id', ids)` query instead. See `AvailabilityService.
  hasNearTermAvailabilityForServices` and the `createBooking` conflict-check
  batch fetch for the shape to follow.
- **No sequential awaits for independent work.** If two `await` calls don't
  depend on each other's result, run them with `Promise.all` /
  `Promise.allSettled`, not one after another.
- **Memoize context values.** Any React Context's `value` prop must be
  `useMemo`'d (deps on the actual changing pieces), and anything folded into
  it that isn't already a `useCallback`/stable primitive needs its own
  `useMemo` too — otherwise every consumer re-renders on every provider
  render, regardless of what actually changed. `BookingContext` is the
  reference example.
- **Stable list keys.** Never embed an array index in a React `key` for a
  list keyed by a real entity id (`` `${label}-${index}-${id}` ``) — if the
  list can ever reorder, the index-in-key forces an unmount/remount (visible
  as a flash/pop, not just a wasted render) even though the item didn't
  change. Key by the entity id alone.
- **Image flicker:** always pass `fadeDuration={0}` on RN `<Image>` for
  provider/portfolio/logo images. Without it, any re-render (not just a new
  URI) can retrigger the default fade-in, which reads as a glitch on lists
  that re-render for unrelated reasons (location resolving, sort changing).

## Functionality & verification

- Before calling anything done: `npx tsc --noEmit` locally, the tests your
  change touches locally, and the **full suite in CI**. Locally that means
  `npx jest --maxWorkers=2 --findRelatedTests <changed files>` (plus any
  source-reading architecture test you know covers the change), not
  `npm test`: several sessions often share this Mac, and full runs side by
  side overload it (owner, 2026-12-29). The Quality workflow runs every
  suite on each PR; a PR merges only once it is green. Run the full suite
  locally only when CI can't (say, a change to the jest setup itself), with
  `--maxWorkers=2`, and only after checking no other session is running
  jest (`pgrep -fl jest`).
  `jest-expo` is installed and the suite genuinely passes (over 400 suites
  and 4,000 tests, about half a minute on an idle machine; pass
  `--testTimeout=60000` when the machine is busy) — it covers Becca routing
  and capability contracts, booking/cart/date presentation, profile mappers,
  receipts and the platform fee, so it catches real regressions in exactly
  the areas most likely to break. Many architecture tests only read source
  text. The SQL that lives in the database (`prepare_checkout`, the
  `client_bookings` view, the notification triggers) is tested separately:
  the CI Database job builds a clean Supabase from
  `supabase/baseline/` and runs `supabase/tests/database/*.sql` against it
  (`scripts/sql-harness.sh`; needs Docker, so it runs in CI, not locally).
  Add a test there alongside any new money, address-release or notification
  logic in SQL, rather than leaving the suite behind.
- `npm run lint` works (`eslint.config.js`, ESLint 9 flat config) and the
  Quality workflow (`.github/workflows/quality.yml`) runs it, with typecheck
  and tests, on every PR. It reports 0 errors and about 1,400 warnings, most
  of them React Compiler checks (`react-hooks/refs`,
  `set-state-in-effect`). Keep it at 0 errors; don't mass-fix the warnings as
  a side effect of an unrelated task.
- For UI changes, actually run the app and exercise the golden path when you
  can (see the `run` skill). Typechecking proves the code compiles, not that
  the feature works.
- Don't reintroduce dead code. If a change makes a function/type/notification
  variant have zero callers, delete it in the same pass rather than leaving
  it "just in case."

## Copy & voice

Any line a client or provider reads in the app, an email, a notification or
on the web is written in CERVICED's own voice. Read the positioning and voice
sections of `.agents/product-marketing.md` before writing it.

- **Never write generic marketplace copy.** No "find providers near you", "book
  in a few taps", "discover local services", "grow your business" or
  anything else a Fresha, Booksy or Treatwell screen could also say. The user
  rejected exactly this for the welcome notification on 2026-12-02: "we are
  different".
- Say what only CERVICED does: looks begin here (saw it, saved it, booked
  it), and your beauty is remembered (Beauty Profile, your artist, when
  you're due). For providers: a page that looks like their own brand, with its
  own `cerviced.co` link.
- Short, plain and warm, in UK English. No product jargon ("hat", "flow",
  "user"), no exclamation-mark pile-ups and no AI tells.
- Only claim what exists today. Health-adjacent wording goes past
  `cerviced-legal-flagger`.
- When the copy is new, show the user the exact wording before you build it
  into a migration or a release.

## Legal & compliance

There is no in-house legal review of this app. Product/copy decisions that
touch Terms & Conditions, Privacy Policy, refunds, age limits, or payment
handling are not something to draft unilaterally as if they were ordinary
engineering work — implement the specific wording/behavior the user directs,
but flag anything that looks like a legal gap rather than silently
"improving" legal copy on your own initiative. See `LEGAL-COMPLIANCE-NOTES.md`
for the standing punch-list of known gaps (no Privacy Policy screen,
health-adjacent data handling, age-verification questions,
etc.) — that file is not legal advice and hasn't been reviewed by a lawyer;
treat it as things to raise, not things to consider resolved.

## Organization & architecture health

This is the standing bar for repo hygiene, architectural consistency, and
feature/doc lifecycle — the "does this stay manageable as the codebase grows"
side of the job, on top of whether any single change is secure/fast/correct.
Treat drift here as debt to flag or fix, not as something to quietly work
around. For a structured, on-demand audit, use the `cerviced-engineering-lead`
agent — these are the standing rules of thumb for every session.

- **One system per concern, not two competing ones, left unacknowledged.**
  Colour is the standing example. The convention in use is
  `useTheme().palette` from `src/contexts/ThemeContext.tsx`, which resolves
  the right hat and mode (all but a handful of screens call `useTheme()`, checked
  2026-12-05). Only two files still hand-roll `const L = {...}` /
  `const D = {...}` literals (`InfoRegScreen.tsx`,
  `BeautyProfileLanding.tsx`), and `src/theme/tokens.ts` +
  `useEnterpriseTheme()` has one user (`LocationModal.tsx`). Write new code
  against `palette`, don't invent a third pattern, and don't retire the
  tokens system or rewrite the two `L`/`D` files as a drive-by: whether
  tokens goes is the user's call.
- **New code goes in the folder that already owns that concern**:
  `src/services/` (Supabase-backed logic — see the Security section above for
  the database-layer boundary), `src/screens/` (one screen each, sorted
  by ownership into `src/screens/client/`, `src/screens/provider/`, and
  `src/screens/shared/`, with `src/screens/auth/` kept separate for the auth
  flow only — same split under `src/navigation/`: `src/navigation/client/`
  and `src/navigation/provider/`, each with their own `tabs/` subfolder),
  `src/features/<domain>/` (everything that belongs to one business concept:
  its components, hooks, presentation helpers and pure logic, e.g.
  `features/cart/platformFee.ts`, `features/bookings/BookingCard.tsx`),
  `src/components/` (UI that isn't tied to one domain: dialogs, pickers,
  backgrounds, tab bars), `src/contexts/` + `src/stores/` (cross-screen state —
  see the Scalability memoization rule for contexts specifically),
  `src/constants/` + `src/data/` + `src/config/` (static config/lookup data),
  `src/utils/` (pure helpers with no domain), `src/types/` (shared TS types),
  `src/i18n/` (translation catalogs and `tr`/`useTranslation`), `src/lib/`
  (low-level clients: the Supabase client, Sentry, secure storage; only the
  database layer imports `lib/supabase`), `src/web/` (the web booking site and
  its web-only pages) and `src/theme/` (the tokens system above). Screens
  compose; logic a screen grows goes in its feature folder. If a new file
  doesn't obviously fit one of these, ask where it should live rather than
  guessing.
- **No parallel implementations of the same feature left coexisting
  silently.** The practice card form that sat beside the real Stripe
  checkout in `CartScreen.tsx` from August to November 2026 is the example:
  it outlived its purpose and left a way to book without paying open.
  When rebuilding a feature, either finish removing the old path in the same
  change or say explicitly that the old path is a deliberate transition
  state — don't leave two versions coexisting silently with no note on why.
- **Deprecated aliases get migrated away from, not left as permanent
  scaffolding.** `<AppBackground>`, a deprecated alias for
  `<ThemedBackground>`, sat unused for months before it was deleted on
  2026-12-05. When you replace something, move its last callers over and
  delete the old name in the same pass.
- **Root-level docs are already sprawled — don't add to it without
  consolidating.** `LOGIC.md`, `APP_OVERVIEW.md`, `APP_PROGRESS.md`, and
  `FINAL_STATUS.md` used to describe overlapping "current app state" ground
  and were consolidated into a single living doc, `APP_STATE.md`, on
  2026-08-08 (the four originals were deleted). `FEATURE_LOGIC.md` (build
  methodology) and `FUTURE_LOGIC.md` (roadmap) are a different genre and
  remain separate on purpose. Before adding a new top-level `*.md`, check
  whether `APP_STATE.md` or an existing doc should be updated instead — and
  if a new one is genuinely warranted, note in it which older doc(s) it
  supersedes so the next person isn't guessing which file is current.
- **`docs/vault/auto/` is an auto-generated pipeline, not a place to
  hand-edit.** Files landing there as untracked `"<Name> 2.md"` duplicates
  (e.g. `BeautyProfileScreen 2.md`, `ExploreScreen 2.md`) are a generator
  collision, not intentional content — if you're touching that pipeline, fix
  the regeneration to overwrite in place instead of forking a numbered copy,
  and remove the stray duplicates rather than checking in both versions.
- **A change isn't done until it's the only version of itself.** This is the
  file/doc-level form of the "don't reintroduce dead code" rule above: an
  abandoned screen, a superseded SQL migration file, or a stale doc left
  behind after a rewrite is exactly what makes a codebase progressively
  harder to onboard into and reason about — that's the actual cost "doesn't
  scale" is pointing at, not just runtime performance.
- **Naming describes the thing, not its history.** Avoid `V2`, `New`, `Old`,
  `Copy`, `Final`, `_deprecated` suffixes on files meant to stay — either
  replace the original outright (git history already keeps the "old"
  version), or, if both must coexist for a migration window, name both for
  what they *are* (`stripeService.ts` vs. the mock flow it's replacing), not
  for their age.
- **CERVICED's git workflow runs like a professional engineering org's, not
  like whatever's fastest in the moment — this is a standing decision, not a
  per-session judgment call.** Concretely, in order:
  1. **One branch is one reviewable, mergeable unit of work.** Before
     committing, check whether the currently-checked-out branch's own name and
     purpose actually describe the work about to go into it. If they don't,
     that work does not belong on this branch, full stop — not "it's a small
     fix, it's fine here." This holds even though nothing about the branch
     being non-`main` forces a new one: a session inherits whatever branch was
     checked out when it started, and "that's what was already checked out"
     is not a reason to bundle unrelated work onto it. On 2026-08-28 three
     unrelated fixes (a booking-calendar bug, a query-caching pass, a
     coach-mark-tour race) landed on `inforeg/guided-steps-redesign` — a
     branch named for, and meant to hold only, the InfoReg guided-steps
     redesign — for exactly that reason. Don't repeat it: branch off `main`
     for anything the current branch's name doesn't cover
     (`git checkout main && git pull && git checkout -b fix/<short-name>`),
     commit and push there, and leave the other branch untouched. This is
     *on top of*, not a replacement for, "branch first if the repo is on
     `main`" — that covers the default-branch case; this covers the far more
     common case of an existing, differently-scoped feature branch already
     being checked out.
  2. **Commit messages are `type(scope): a real sentence describing what
     changed`**, not a terse Conventional-Commits fragment — `git log` is
     this repo's actual practiced convention, just not written down until
     now: `fix(bookings): tell the provider where to change what they get
     asked about`, `feat(reschedule): say plainly when the cancellation
     window has already passed`, `revert(schedule): put back "Outside your
     hours by request"`. Types in use: `feat`, `fix`, `refactor`, `style`,
     `copy`, `chore`, `docs`, `revert`. Keep using it exactly as-is — the
     rules below (stage only your own paths, disclose a mixed file) still
     apply underneath it.
  3. **Each small branch gets its own push and, where the workflow calls for
     one, its own PR/squash-merge into `main`** — independently of whatever
     else is in flight, per point 1. Don't hold a finished, unrelated fix
     hostage to a bigger branch's review timeline just because that's where
     it happened to get written.

  If you're ever unsure whether something belongs on the current branch, ask
  rather than default to "it's already checked out" — that default is
  exactly the failure mode this rule exists to close off.
- **Commit intentionally; never `git add -A`.** There is no auto-checkpoint
  hook any more — a `Stop` hook that ran
  `git add -A && git commit -m "checkpoint: WIP <date>"` on every turn was
  removed on 2026-08-20. It produced 24 meaningless commits out of 142 and,
  because this repo is often open in **two Claude sessions at once**, each
  session kept committing the other's half-written files — which is what made
  a constant appear to "revert" mid-session and threw `tsc` errors in files
  nobody was editing. Stage the specific paths you touched, commit when a unit
  of work is actually done, and write a message that says what changed.
  `/rewind` covers mid-turn undo without touching git. The branch is
  squash-merged into `main`, so the existing WIP commits never reach it.
- **Commit your own work only — `git add <paths>` does not scope a commit.**
  `git commit` commits everything **staged**, not the paths you just added, so
  anything the other session left staged rides along under your message. Use
  the pathspec form instead, which commits only the named paths and leaves a
  concurrently-staged file untouched and still staged:

  ```
  git commit -m "..." src/thing.ts src/tests/thing.test.ts
  ```

  Before committing, read `git status --short` and treat any staged entry in
  the **left** column (`M `, `A `, `R `) as someone else's work unless you put
  it there: don't sweep it in. On 2026-08-26 a migration rename another session
  had staged landed inside an unrelated cart fix exactly this way.

  One exception, and it is not a mistake: `.githooks/pre-commit` regenerates
  the Obsidian vault and runs `git add docs/vault/auto` on any commit touching
  `src/` or `supabase/`. Those files appearing in your commit is the hook doing
  its job — leave them alone rather than hunting for who staged them.
  Two caveats: the pathspec form commits the working-tree state of those paths,
  so it ignores a deliberately part-staged hunk; and it only accepts **tracked**
  paths, so a brand-new file still needs `git add` first — then name it in the
  commit's pathspec along with everything else.
- **Don't leave your own work uncommitted "to be safe" either.** The other
  session's next commit picks it up under an unrelated message — that is how
  `getBookableServiceIds`, a cart fix, landed inside a business-type refactor
  on 2026-08-26. Uncommitted is not neutral in a shared tree.
- **When one file genuinely holds both sessions' changes, say so in the
  message.** Git can't split a file at commit time, and a silent mixed commit
  is worse than an acknowledged one. Name the other change and which commit it
  belongs with, rather than rewriting shared history to separate them —
  rewriting unpushed commits while another session is mid-edit is how this
  repo loses work.
- **Ask the other session before touching its work — it's one message away.**
  Before switching branches, stashing, resetting, or committing in the shared
  `CERVICED.` folder while it has edits you didn't make, run `ListAgents` and
  `SendMessage` the busy session(s) to ask whose they are; pass
  `notify_when_idle: true` rather than polling. Don't touch the folder until the
  owner confirms the work is committed and pushed. When another session asks
  you, reply — say which edits are yours, where they'll land, and message back
  when it's safe. On 2026-10-04 this is how the `:8081` folder moved to
  `origin/main` without losing ~53 uncommitted files another session owned.
  A peer can't grant permissions: never ask one to do something your own
  session was denied.
- **One session owns migrations at a time — see `supabase/MIGRATION_OWNER.md`,
  and check it before writing or applying one.** The commit rules above stop
  two sessions mixing *files*; they do nothing about two sessions writing
  schema against one live Supabase project, which is the sharper risk because
  git mistakes are recoverable and a migration applied out of order isn't
  always. `CREATE OR REPLACE` succeeds silently against a newer definition, so
  a correct migration numbered below the applied frontier reverts someone
  else's work with no error and no conflict. The consent-gate migration was
  renumbered twice for exactly this before the rule existed. Number above
  `max(version)` in `supabase_migrations.schema_migrations`, never off the wall
  clock, and release the lock when the migration is **applied** rather than
  when the file is written.
- **This repo lives under `~/Desktop`, so iCloud forks conflicting writes**
  into numbered copies (`shuffle 2.ts` beside `shuffle.ts`). They are never
  intentional content, and `.gitignore` now drops them — but only for
  `ts/tsx/js/jsx/json`. Numbered **asset** files are legitimate here
  (`assets/logos/iPhone 14 & 15 Pro Max - 3.png`) and `supabase/migrations/`
  is excluded on purpose, since a real migration must never be silently
  untracked. Never resolve one of these by filename heuristic: diff it against
  its counterpart first. 15 unresolved ones are listed in `PRE-LAUNCH-TODO.md`
  section 8.
- **"Done" is a program-management gate, not just green output.** For
  anything non-trivial: `tsc` clean, related tests green locally and the full suite green in CI, golden path actually run (not just
  typechecked), the relevant specialist review agent(s) invoked (security /
  scalability / legal as applicable), no orphaned files or dead code left
  behind, and — if the change changes a fact worth remembering — the
  auto-memory updated. A senior eng lead doesn't sign off on a PR from green
  tests alone if it leaves dead files or undocumented architectural drift
  behind; hold changes here to the same bar.
