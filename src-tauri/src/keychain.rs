//! OS-native secure storage for the application encryption key.
//!
//! The AES-256 key that encrypts tokens/passwords in the SQLite database used to
//! live in a plaintext `velo.key` file next to `velo.db` in the app data dir —
//! anyone with read access to that folder could decrypt everything. This module
//! moves the key into the OS-native credential store (Windows Credential Manager,
//! macOS Keychain, Linux Secret Service) via the `keyring` crate, so the key is
//! protected by the user's OS login and never sits on disk in the clear.
//!
//! The key bytes are carried as a base64 string (valid UTF-8), so `set_password`/
//! `get_password` are the correct API here (vs `set_secret`/`get_secret`, which
//! are only needed for raw non-UTF-8 bytes).

use keyring::Entry;

/// Reverse-DNS app identifier — matches the AUMID set in `lib.rs` and the bundle
/// identifier in `tauri.conf.json`. Changing this orphans previously stored keys.
const SERVICE: &str = "com.velomail.app";
const ACCOUNT: &str = "velo-encryption-key";

fn entry() -> Result<Entry, String> {
    Entry::new(SERVICE, ACCOUNT).map_err(|e| e.to_string())
}

/// Read the stored key.
///
/// Returns `Ok(Some(base64))` when present, `Ok(None)` when genuinely absent, and
/// `Err(..)` only for real backend failures. The `None` vs `Err` distinction is
/// load-bearing: the frontend must treat a real error differently from "no key"
/// so it never mints a fresh key (which would orphan existing ciphertext).
#[tauri::command]
pub fn keychain_get() -> Result<Option<String>, String> {
    match entry()?.get_password() {
        Ok(s) => Ok(Some(s)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(e) => Err(e.to_string()),
    }
}

/// Store (or overwrite) the key.
#[tauri::command]
pub fn keychain_set(secret: String) -> Result<(), String> {
    entry()?.set_password(&secret).map_err(|e| e.to_string())
}

/// Delete the stored key. A missing entry is treated as success (idempotent).
#[tauri::command]
pub fn keychain_delete() -> Result<(), String> {
    match entry()?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(e) => Err(e.to_string()),
    }
}
