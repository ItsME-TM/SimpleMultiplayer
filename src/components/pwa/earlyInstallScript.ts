/**
 * Catches Chrome's install event before React hydrates; it fires once per page load, often early.
 * Inlined into <head> by the root layout; installPrompt.ts picks the saved event up from window.
 * Kept out of the client module so the server layout gets the plain string.
 */
export const EARLY_INSTALL_SCRIPT =
  "window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();window.__deferredInstall=e;});";
