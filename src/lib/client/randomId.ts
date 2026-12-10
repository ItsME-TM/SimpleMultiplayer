const UUID_BYTE_COUNT = 16;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * UUID v4 built from crypto.getRandomValues, because crypto.randomUUID only works on
 * HTTPS/localhost and players may open the game over a LAN address while testing.
 */
export function createUuid(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(UUID_BYTE_COUNT));
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // RFC 4122 variant

  const hex = bytesToHex(bytes);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** A long random secret (64 hex characters). */
export function createSecretToken(): string {
  return bytesToHex(crypto.getRandomValues(new Uint8Array(32)));
}
