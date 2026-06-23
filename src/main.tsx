import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { router } from "./router";
import ThreadWindow from "./ThreadWindow";
import ComposerWindow from "./ComposerWindow";
import "./styles/globals.css";

const params = new URLSearchParams(window.location.search);
const isThreadWindow = params.has("thread") && params.has("account");
const isComposerWindow = params.has("compose");

// Migrate the encryption key from the legacy plaintext file into the OS keychain.
// Main window only, so secondary windows don't race the credential store. Idempotent
// and fire-and-forget; getOrCreateKey also self-heals if a read lands first.
if (!isThreadWindow && !isComposerWindow) {
  import("./utils/crypto")
    .then((m) => m.migrateKeyToKeychain())
    .catch((err) => console.error("Key migration failed:", err));
}

function Root() {
  if (isThreadWindow) return <ThreadWindow />;
  if (isComposerWindow) return <ComposerWindow />;
  return <RouterProvider router={router} />;
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
);
