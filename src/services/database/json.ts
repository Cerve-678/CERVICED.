import type { Json } from '../../types/supabase';

/**
 * The one place a typed value crosses into or out of a jsonb column.
 *
 * The generated database types (src/types/supabase.ts) describe every jsonb
 * column as `Json`, which an app type such as `IntakeFormQuestion[]` never
 * matches structurally: TypeScript can't prove an interface has no
 * non-JSON members. Naming the crossing keeps it greppable instead of a
 * scatter of `as unknown as` casts.
 *
 * The caller vouches for the shape: `toJson` only for plain data (no Dates,
 * functions or class instances); `fromJson` only for columns the app itself
 * writes in that shape.
 */
export function toJson<T>(value: T): NonNullable<Json> {
  // A null `value` passes through unchanged at run time; only nullable
  // columns are ever written with one.
  return value as unknown as NonNullable<Json>;
}

export function fromJson<T>(value: Json | null | undefined): T {
  return value as unknown as T;
}
