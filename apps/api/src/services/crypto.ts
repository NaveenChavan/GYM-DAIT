import { SignJWT, jwtVerify } from 'jose';
import { UserRoleSchema, UserTierSchema } from '@coachos/shared';
import type { AuthUser } from '../env';

/**
 * Edge-native password hashing and JWT signing.
 * Source of truth: docs/03_SYSTEM_ARCHITECTURE.md §5.1 and
 * docs/02_TECH_STACK.md §2.5.
 *
 * Cloudflare Workers expose `crypto.subtle`; Node's `crypto` module and
 * `bcryptjs` are deliberately never imported.
 */

const PBKDF2_ITERATIONS = 100_000;
const SALT_BYTES = 16;
const KEY_BITS = 256;
const JWT_EXPIRY = '7d';
const HASH_PREFIX = 'pbkdf2';

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join(
    '',
  );
}

function fromHex(hex: string): Uint8Array | null {
  if (hex.length % 2 !== 0 || !/^[0-9a-f]+$/i.test(hex)) {
    return null;
  }
  const bytes = new Uint8Array(hex.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(hex.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

async function derivePasswordBytes(
  password: string,
  salt: Uint8Array,
  iterations: number,
): Promise<Uint8Array> {
  const material = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      hash: 'SHA-256',
      salt,
      iterations,
    },
    material,
    KEY_BITS,
  );
  return new Uint8Array(bits);
}

/** Constant-time byte comparison to avoid password hash timing leaks. */
function timingSafeEqual(
  left: Uint8Array,
  right: Uint8Array,
): boolean {
  if (left.length !== right.length) {
    return false;
  }
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
}

/**
 * Hash a password in the exact storage format:
 * `pbkdf2:100000:<salt_hex>:<hash_hex>`.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES));
  const derived = await derivePasswordBytes(
    password,
    salt,
    PBKDF2_ITERATIONS,
  );
  return `${HASH_PREFIX}:${PBKDF2_ITERATIONS}:${toHex(salt)}:${toHex(derived)}`;
}

/** Verify a password against a stored PBKDF2 hash. */
export async function verifyPassword(
  password: string,
  storedHash: string,
): Promise<boolean> {
  const parts = storedHash.split(':');
  if (parts.length !== 4 || parts[0] !== HASH_PREFIX) {
    return false;
  }

  const iterations = Number(parts[1]);
  if (
    !Number.isInteger(iterations) ||
    iterations < 1 ||
    iterations > 1_000_000
  ) {
    return false;
  }

  const salt = fromHex(parts[2] ?? '');
  const expected = fromHex(parts[3] ?? '');
  if (!salt || !expected) {
    return false;
  }

  const actual = await derivePasswordBytes(password, salt, iterations);
  return timingSafeEqual(actual, expected);
}

function secretKey(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}

/** Sign a 7-day HS256 token containing only non-sensitive claims. */
export async function signAuthToken(
  user: AuthUser,
  secret: string,
): Promise<string> {
  return new SignJWT({
    email: user.email,
    role: user.role,
    tier: user.tier,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime(JWT_EXPIRY)
    .sign(secretKey(secret));
}

/** Verify and narrow a JWT; returns `null` for any invalid token. */
export async function verifyAuthToken(
  token: string,
  secret: string,
): Promise<AuthUser | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(secret), {
      algorithms: ['HS256'],
    });

    const role = UserRoleSchema.safeParse(payload['role']);
    const tier = UserTierSchema.safeParse(payload['tier']);
    if (
      typeof payload.sub !== 'string' ||
      typeof payload['email'] !== 'string' ||
      !role.success ||
      !tier.success
    ) {
      return null;
    }

    return {
      id: payload.sub,
      email: payload['email'],
      role: role.data,
      tier: tier.data,
    };
  } catch {
    return null;
  }
}
