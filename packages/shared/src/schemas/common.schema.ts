import { z } from 'zod';

/**
 * Shared primitives used across every contract.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §3–§6.
 */

/** Non-empty opaque identifier (UUIDs, deterministic composites, coach codes). */
export const IdSchema = z
  .string()
  .min(1, 'ID is required')
  .max(160, 'ID is too long')
  .regex(/^\S+$/, 'ID must not contain whitespace');

/** Seed-catalog identifiers are always lowercase snake_case. */
export const SnakeCaseIdSchema = z
  .string()
  .min(2)
  .max(80)
  .regex(/^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$/, 'Expected a lowercase snake_case ID');

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Calendar date in `YYYY-MM-DD` form. Rejects impossible dates such as
 * `2026-02-30` instead of relying on `Date.parse` rollover behaviour.
 */
export const IsoDateSchema = z
  .string()
  .regex(ISO_DATE_PATTERN, 'Expected a YYYY-MM-DD date')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(parsed.getTime()) &&
      parsed.toISOString().slice(0, 10) === value
    );
  }, 'Invalid calendar date');

/**
 * Accepts ISO-8601 timestamps and SQLite `datetime('now')` output
 * (`YYYY-MM-DD HH:MM:SS`). Only used for client-supplied audit fields.
 */
export const IsoTimestampSchema = z
  .string()
  .min(10)
  .max(40)
  .refine((value) => !Number.isNaN(Date.parse(value)), 'Invalid timestamp');

/** Human-readable single line of copy (labels, cues, nudges). */
export const ShortTextSchema = z.string().trim().min(1).max(300);
