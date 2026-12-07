// Regenerates src/types/supabase.ts from the linked Supabase project.
//
//   npm run gen:types
//
// Needs the Supabase CLI logged in and linked (supabase/.temp/project-ref);
// it reads the live catalog through the Management API, so no Docker and no
// database password. Commit the result alongside the migration that changed
// the schema, so the types always describe what production actually has.
//
// One adjustment is made to what the CLI prints: every database-function
// argument also accepts null. Postgres passes NULL to any argument, and the
// app relies on that ("null = any date", "no reason given"), but the
// generator types arguments as non-null, which would force a cast at every
// such call. Nothing else is changed.

import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(root, 'src', 'types', 'supabase.ts');

const generated = execFileSync(
  'supabase',
  ['gen', 'types', 'typescript', '--linked', '--schema', 'public'],
  { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'], maxBuffer: 64 * 1024 * 1024 },
);

const start = generated.indexOf('export type Json');
if (start < 0 || !generated.includes('Functions: {')) {
  throw new Error('The CLI output does not look like Supabase types. Nothing was written.');
}
const source = generated.slice(start);

/** Splits `a: string; b?: number[]` (or newline-separated members) at depth 0. */
function splitMembers(body) {
  const members = [];
  let depth = 0;
  let current = '';
  for (const ch of body) {
    if (ch === '{' || ch === '(' || ch === '<' || ch === '[') depth += 1;
    if (ch === '}' || ch === ')' || ch === '>' || ch === ']') depth -= 1;
    if (depth === 0 && (ch === ';' || ch === '\n')) {
      if (current.trim()) members.push(current);
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim()) members.push(current);
  return members;
}

function nullableArgs(body) {
  const multiline = body.includes('\n');
  const members = splitMembers(body).map((member) => {
    const text = member.trim();
    if (/\|\s*null$/.test(text)) return text;
    return `${text} | null`;
  });
  if (members.length === 0) return body;
  if (!multiline) return ` ${members.join('; ')} `;
  const indent = body.match(/\n(\s*)\S/)?.[1] ?? '          ';
  const closing = body.match(/\n(\s*)$/)?.[1] ?? '        ';
  return `\n${members.map((m) => indent + m).join('\n')}\n${closing}`;
}

const fnStart = source.indexOf('    Functions: {');
const fnEnd = source.indexOf('    Enums: {', fnStart);
if (fnStart < 0 || fnEnd < 0) throw new Error('Could not find the Functions section. Nothing was written.');

let functions = source.slice(fnStart, fnEnd);
let out = '';
let cursor = 0;
let changed = 0;
for (;;) {
  const at = functions.indexOf('Args: {', cursor);
  if (at < 0) break;
  const open = at + 'Args: '.length;
  let depth = 0;
  let close = open;
  for (; close < functions.length; close += 1) {
    if (functions[close] === '{') depth += 1;
    if (functions[close] === '}') {
      depth -= 1;
      if (depth === 0) break;
    }
  }
  out += functions.slice(cursor, open + 1) + nullableArgs(functions.slice(open + 1, close));
  cursor = close;
  changed += 1;
}
functions = out + functions.slice(cursor);

const header = [
  '// GENERATED from the linked Supabase project by `npm run gen:types`',
  '// (scripts/generate-supabase-types.mjs). Do not edit by hand: change the',
  '// schema with a migration, then regenerate. Function arguments are widened',
  '// to accept null; see the script for why.',
  '',
].join('\n');

await writeFile(target, header + source.slice(0, fnStart) + functions + source.slice(fnEnd), 'utf8');
console.log(`Wrote ${path.relative(root, target)} (${changed} function signatures widened to accept null arguments).`);
