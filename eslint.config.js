// eslint.config.js — ESLint 9 flat config.
// `npm run lint` was broken (no config file at all) until this existed.
const expoConfig = require('eslint-config-expo/flat');

module.exports = [
  {
    // In flat config, a global ignore must live in its own object. Keeping it
    // beside `rules` only scoped it to that one config item, so ESLint still
    // traversed Deno functions and stale agent worktrees.
    ignores: [
      'docs/vault/**',
      'supabase/functions/**', // Deno runtime, not Node/RN — different globals
      'dist/**',
      '.expo/**',
      '.claude/**', // includes at least one leftover agent worktree
      '.conv.ts', // local one-off diagnostics, not application source
      '.err.ts',
      'jest.setup.js', // executed by Jest with Jest/Node globals
    ],
  },
  ...expoConfig,
  {
    rules: {
      // React Native renders text natively, not as HTML. Apostrophes and quote
      // marks in <Text> are safe and escaping them makes customer copy harder
      // to read and maintain.
      'react/no-unescaped-entities': 'off',
      // Keep this visible during cleanup without blocking a release for the
      // existing memoized leaf components.
      'react/display-name': 'warn',
      // eslint-plugin-react-hooks 7 ships the React Compiler's analysis as
      // lint rules and enables them as ERRORS. The compiler runs only on
      // src/features and src/components (babel.config.js), and where a
      // component breaks one of these rules it simply skips that component,
      // so they are not bugs today. The patterns they flag are the ordinary
      // ones here:
      // Animated.Value / gesture state held in useRef and read while rendering
      // (383 of the 472 hits are `refs`), setState inside an effect to sync
      // from props. They are advisory until the compiler is adopted, so they
      // stay visible as warnings rather than failing every PR on code that
      // predates them. Clearing them is how a component (and later a screen)
      // gets compiled. `rules-of-hooks` is untouched and still enforced.
      'react-hooks/refs': 'warn',
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/preserve-manual-memoization': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/purity': 'warn',
      'react-hooks/use-memo': 'warn',
      // A missing dependency leaves a callback reading old values (a stale
      // `t` kept showing the previous language), so it fails the build. A
      // dependency left out on purpose needs an eslint-disable-next-line
      // comment that says why.
      'react-hooks/exhaustive-deps': 'error',
    },
  },
  {
    // The Supabase access boundary (CLAUDE.md, Security): only the database
    // layer talks to Supabase, and everything else imports its functions
    // through services/databaseService. Architecture tests already check the
    // first half after the fact; this makes both halves an editor error.
    files: ['src/**/*.{ts,tsx}'],
    ignores: [
      'src/services/database/**',
      'src/services/databaseService.ts',
      'src/lib/**',
      'src/tests/**', // tests import topic files directly to unit-test them
    ],
    rules: {
      'no-restricted-imports': ['error', {
        paths: [{
          name: '@supabase/supabase-js',
          importNames: ['createClient'],
          message: 'Only src/lib/supabase.ts creates the Supabase client. Types such as Session are fine.',
        }],
        patterns: [
          {
            group: ['**/lib/supabase', '**/lib/supabase.*'],
            message: 'Only src/services/database/* may import the Supabase client. Add the query to the topic file that owns the table and import it from services/databaseService.',
          },
          {
            group: ['**/services/database/*', './database/*', '../database/*'],
            message: 'Import database functions from services/databaseService, not from a topic file directly.',
          },
        ],
      }],
    },
  },
];
