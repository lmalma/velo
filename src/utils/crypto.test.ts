import { describe, it, expect, vi, beforeEach } from "vitest";
import { createMockTauriFs } from "@/test/mocks";

const tauriFs = createMockTauriFs();

vi.mock("@tauri-apps/plugin-fs", () => tauriFs.mock);

// In-memory keychain backing the mocked Rust `keychain_*` commands.
const keychain = { value: null as string | null };

function defaultInvoke(cmd: string, args?: Record<string, unknown>): Promise<unknown> {
  switch (cmd) {
    case "keychain_get":
      return Promise.resolve(keychain.value);
    case "keychain_set":
      keychain.value = (args?.secret as string) ?? null;
      return Promise.resolve();
    case "keychain_delete":
      keychain.value = null;
      return Promise.resolve();
    default:
      return Promise.reject(new Error(`unexpected command ${cmd}`));
  }
}

const invoke = vi.fn(defaultInvoke);

vi.mock("@tauri-apps/api/core", () => ({ invoke }));

describe("crypto", () => {
  beforeEach(() => {
    vi.resetModules();
    tauriFs.store.clear();
    tauriFs.mock.remove.mockClear();
    tauriFs.mock.writeTextFile.mockClear();
    tauriFs.mock.readTextFile.mockClear();
    keychain.value = null;
    invoke.mockReset();
    invoke.mockImplementation(defaultInvoke);
  });

  it("encrypts and decrypts a value roundtrip", async () => {
    const { encryptValue, decryptValue } = await import("./crypto");
    const plaintext = "my-secret-api-key-12345";
    const encrypted = await encryptValue(plaintext);

    expect(encrypted).not.toBe(plaintext);
    expect(encrypted.split(":")).toHaveLength(2);

    const decrypted = await decryptValue(encrypted);
    expect(decrypted).toBe(plaintext);
  });

  it("produces different ciphertext for same plaintext (random IV)", async () => {
    const { encryptValue } = await import("./crypto");
    const plaintext = "same-value";
    const enc1 = await encryptValue(plaintext);
    const enc2 = await encryptValue(plaintext);
    expect(enc1).not.toBe(enc2);
  });

  it("decryptValue throws on invalid format", async () => {
    const { decryptValue } = await import("./crypto");
    await expect(decryptValue("not-valid")).rejects.toThrow("Invalid encrypted value format");
  });

  it("isEncrypted returns true for encrypted values", async () => {
    const { encryptValue, isEncrypted } = await import("./crypto");
    const encrypted = await encryptValue("test");
    expect(isEncrypted(encrypted)).toBe(true);
  });

  it("isEncrypted returns false for plaintext", async () => {
    const { isEncrypted } = await import("./crypto");
    expect(isEncrypted("sk-ant-1234567890abcdef")).toBe(false);
    expect(isEncrypted("")).toBe(false);
    expect(isEncrypted("just-a-regular-string")).toBe(false);
  });

  it("handles empty string encryption", async () => {
    const { encryptValue, decryptValue } = await import("./crypto");
    const encrypted = await encryptValue("");
    const decrypted = await decryptValue(encrypted);
    expect(decrypted).toBe("");
  });

  it("handles unicode content", async () => {
    const { encryptValue, decryptValue } = await import("./crypto");
    const plaintext = "Hello World! שלום עולם 🔐";
    const encrypted = await encryptValue(plaintext);
    const decrypted = await decryptValue(encrypted);
    expect(decrypted).toBe(plaintext);
  });

  it("generates a new key into the keychain on a fresh install (never a file)", async () => {
    const { encryptValue } = await import("./crypto");
    await encryptValue("first");

    expect(invoke).toHaveBeenCalledWith("keychain_set", { secret: expect.any(String) });
    expect(tauriFs.mock.writeTextFile).not.toHaveBeenCalled();
    expect(keychain.value).toBeTruthy();
  });

  it("reads an existing key from the keychain without rewriting it", async () => {
    const mockKey = btoa(String.fromCharCode(...new Uint8Array(32).fill(42)));
    keychain.value = mockKey;

    const { encryptValue, decryptValue } = await import("./crypto");
    const encrypted = await encryptValue("kc-roundtrip");

    expect(invoke).not.toHaveBeenCalledWith("keychain_set", expect.anything());
    expect(await decryptValue(encrypted)).toBe("kc-roundtrip");
  });

  it("migrates the legacy key file into the keychain, then deletes the file", async () => {
    const mockKey = btoa(String.fromCharCode(...new Uint8Array(32).fill(5)));
    tauriFs.store.set("velo.key", mockKey);

    const { encryptValue, decryptValue } = await import("./crypto");
    const encrypted = await encryptValue("migrated");

    expect(invoke).toHaveBeenCalledWith("keychain_set", { secret: mockKey });
    expect(tauriFs.mock.remove).toHaveBeenCalledWith(
      "velo.key",
      expect.objectContaining({ baseDir: 26 }),
    );
    expect(keychain.value).toBe(mockKey);
    // Same key bytes survive the move, so pre-existing ciphertext still decrypts.
    expect(await decryptValue(encrypted)).toBe("migrated");
  });

  it("does NOT delete the legacy file if keychain read-back fails verification", async () => {
    const mockKey = btoa(String.fromCharCode(...new Uint8Array(32).fill(7)));
    tauriFs.store.set("velo.key", mockKey);
    // keychain_set silently drops the value → read-back never matches.
    invoke.mockImplementation((cmd: string) =>
      cmd === "keychain_get" ? Promise.resolve(null) : Promise.resolve(),
    );

    const { encryptValue, decryptValue } = await import("./crypto");
    const encrypted = await encryptValue("safety");

    expect(tauriFs.mock.remove).not.toHaveBeenCalled();
    // App keeps working via the still-present legacy file.
    expect(await decryptValue(encrypted)).toBe("safety");
  });

  it("falls back to the legacy file when the keychain is unavailable", async () => {
    const mockKey = btoa(String.fromCharCode(...new Uint8Array(32).fill(9)));
    tauriFs.store.set("velo.key", mockKey);
    invoke.mockImplementation(() => Promise.reject(new Error("no secret service")));

    const { encryptValue, decryptValue } = await import("./crypto");
    const encrypted = await encryptValue("offline");

    expect(tauriFs.mock.remove).not.toHaveBeenCalled();
    expect(tauriFs.mock.readTextFile).toHaveBeenCalledWith(
      "velo.key",
      expect.objectContaining({ baseDir: 26 }),
    );
    expect(await decryptValue(encrypted)).toBe("offline");
  });

  it("migrateKeyToKeychain is idempotent when a key is already stored", async () => {
    keychain.value = "already-there";

    const { migrateKeyToKeychain } = await import("./crypto");
    const result = await migrateKeyToKeychain();

    expect(result).toBe("already-there");
    expect(invoke).not.toHaveBeenCalledWith("keychain_set", expect.anything());
    expect(tauriFs.mock.remove).not.toHaveBeenCalled();
  });
});
