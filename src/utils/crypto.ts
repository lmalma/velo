/**
 * Application-level AES-GCM encryption.
 *
 * The 32-byte key is stored in the OS-native credential store (Windows Credential
 * Manager, macOS Keychain, Linux Secret Service) via Rust `keychain_*` commands,
 * so it is protected by the user's OS login and never sits on disk in the clear.
 *
 * Earlier versions stored the key as a plaintext `velo.key` file in the app data
 * directory, right next to the database — anyone with read access to that folder
 * could decrypt everything. {@link migrateKeyToKeychain} moves that legacy key
 * into the keychain on first launch and deletes the file, but only after a
 * verified read-back so a keychain failure can never lock a user out of their
 * already-encrypted data. The file path is also kept as a permanent fallback for
 * environments without a working credential store (e.g. headless Linux).
 */

import { exists, readTextFile, writeTextFile, mkdir, remove, BaseDirectory } from "@tauri-apps/plugin-fs";
import { invoke } from "@tauri-apps/api/core";

const KEY_FILE_NAME = "velo.key";
const ALGORITHM = "AES-GCM";
const KEY_LENGTH = 256;
const IV_LENGTH = 12;
const FS_OPTIONS = { baseDir: BaseDirectory.AppData };

let cachedKey: CryptoKey | null = null;

function base64Encode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

function base64Decode(str: string): Uint8Array {
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function ensureAppDataDir(): Promise<void> {
  try {
    await mkdir("", { ...FS_OPTIONS, recursive: true });
  } catch {
    // directory may already exist
  }
}

// Web Crypto API accepts BufferSource (ArrayBuffer | ArrayBufferView).
// TypeScript's ES2021 lib types are strict about Uint8Array<ArrayBufferLike> vs ArrayBufferView<ArrayBuffer>.
// This cast satisfies the type checker while passing the Uint8Array directly to the API.
function asBufferSource(arr: Uint8Array): BufferSource {
  return arr as unknown as BufferSource;
}

/**
 * One-time, idempotent migration of the encryption key from the legacy plaintext
 * `velo.key` file into the OS keychain. Safe to call on every launch and from
 * concurrent windows.
 *
 * Returns the key (base64) when it is available — already in the keychain, just
 * migrated, or still in the legacy file when the keychain copy could not be
 * verified — or `null` when no key exists yet (fresh install) or the keychain is
 * unavailable. The legacy file is deleted ONLY after a verified keychain
 * read-back, so a keychain failure can never lock the user out of encrypted data.
 */
export async function migrateKeyToKeychain(): Promise<string | null> {
  let existing: string | null;
  try {
    existing = await invoke<string | null>("keychain_get");
  } catch (err) {
    // Keychain backend unavailable (e.g. headless Linux). Do not touch the
    // legacy file — the caller degrades to reading it directly.
    console.warn("Keychain unavailable; skipping key migration:", err);
    return null;
  }

  // Already migrated (also covers re-launches and multi-window races).
  if (existing) return existing;

  // Keychain reachable but empty — migrate the legacy file if one exists.
  if (!(await exists(KEY_FILE_NAME, FS_OPTIONS))) {
    return null; // fresh install; caller generates a new key into the keychain
  }
  const fileKeyB64 = (await readTextFile(KEY_FILE_NAME, FS_OPTIONS)).trim();

  try {
    await invoke("keychain_set", { secret: fileKeyB64 });
    // Verify the write succeeded before deleting the plaintext file.
    const readback = await invoke<string | null>("keychain_get");
    if (readback === fileKeyB64) {
      try {
        await remove(KEY_FILE_NAME, FS_OPTIONS);
      } catch (err) {
        // Key is safely in the keychain; a leftover file is non-fatal.
        console.warn("Key migrated but legacy file could not be removed:", err);
      }
      return fileKeyB64;
    }
    // Read-back mismatch — keep the file and keep using it.
    console.warn("Keychain read-back mismatch; keeping legacy key file.");
    return fileKeyB64;
  } catch (err) {
    // Write/verify failed — leave the file intact so the app keeps working.
    console.warn("Key migration to keychain failed; keeping legacy key file:", err);
    return fileKeyB64;
  }
}

/**
 * Resolve the raw key bytes (base64) from the keychain, migrating from / falling
 * back to the legacy file as needed. Returns null only when no key exists anywhere.
 */
async function resolveKeyB64(): Promise<string | null> {
  const fromKeychain = await migrateKeyToKeychain();
  if (fromKeychain) return fromKeychain;

  // Keychain empty or unavailable — fall back to a legacy file if one remains.
  if (await exists(KEY_FILE_NAME, FS_OPTIONS)) {
    return (await readTextFile(KEY_FILE_NAME, FS_OPTIONS)).trim();
  }
  return null;
}

async function getOrCreateKey(): Promise<CryptoKey> {
  if (cachedKey) return cachedKey;

  let rawKeyB64 = await resolveKeyB64();
  if (!rawKeyB64) {
    // Truly fresh install (or keychain empty with no legacy file): generate a new
    // key and store it directly in the keychain — never write a plaintext file again.
    const rawKey = new Uint8Array(KEY_LENGTH / 8);
    crypto.getRandomValues(rawKey);
    rawKeyB64 = base64Encode(rawKey);

    try {
      await invoke("keychain_set", { secret: rawKeyB64 });
    } catch (err) {
      // Keychain write failed (unavailable) — fall back to a file so the app
      // remains functional in degraded environments.
      console.warn("Could not store key in secure storage, using file:", err);
      await ensureAppDataDir();
      await writeTextFile(KEY_FILE_NAME, rawKeyB64, FS_OPTIONS);
    }
  }

  const rawKey = base64Decode(rawKeyB64);
  cachedKey = await crypto.subtle.importKey(
    "raw",
    asBufferSource(rawKey),
    { name: ALGORITHM },
    false,
    ["encrypt", "decrypt"],
  );

  return cachedKey;
}

/**
 * Encrypt a plaintext string. Returns a base64 string in the format: iv:ciphertext
 * (GCM tag is appended to ciphertext by the Web Crypto API)
 */
export async function encryptValue(plaintext: string): Promise<string> {
  const key = await getOrCreateKey();
  const iv = new Uint8Array(IV_LENGTH);
  crypto.getRandomValues(iv);

  const encoder = new TextEncoder();
  const data = encoder.encode(plaintext);

  const encrypted = await crypto.subtle.encrypt(
    { name: ALGORITHM, iv: asBufferSource(iv) },
    key,
    asBufferSource(data),
  );

  const ivB64 = base64Encode(iv);
  const ciphertextB64 = base64Encode(new Uint8Array(encrypted));
  return `${ivB64}:${ciphertextB64}`;
}

/**
 * Decrypt a value produced by encryptValue. Returns the original plaintext.
 */
export async function decryptValue(encrypted: string): Promise<string> {
  const key = await getOrCreateKey();

  const parts = encrypted.split(":");
  if (parts.length !== 2) {
    throw new Error("Invalid encrypted value format");
  }
  const [ivB64, ciphertextB64] = parts;
  if (!ivB64 || !ciphertextB64) {
    throw new Error("Invalid encrypted value format");
  }

  const iv = base64Decode(ivB64);
  const ciphertext = base64Decode(ciphertextB64);

  const decrypted = await crypto.subtle.decrypt(
    { name: ALGORITHM, iv: asBufferSource(iv) },
    key,
    asBufferSource(ciphertext),
  );

  const decoder = new TextDecoder();
  return decoder.decode(decrypted);
}

/**
 * Check if a value looks like it's already encrypted (base64:base64 format).
 */
export function isEncrypted(value: string): boolean {
  const parts = value.split(":");
  if (parts.length !== 2) return false;
  try {
    atob(parts[0]!);
    atob(parts[1]!);
    // Encrypted values have a 12-byte IV (16 chars base64) and substantial ciphertext
    return parts[0]!.length === 16;
  } catch {
    return false;
  }
}
