import Echo from "laravel-echo";
import Pusher from "pusher-js";

/** @type {import("laravel-echo").default<"reverb"> | null} */
let echoInstance = null;

/**
 * Lazily creates a Laravel Echo (Reverb) client authenticated with the user's
 * Sanctum Bearer token. Returns null when VITE_REVERB_APP_KEY is not configured
 * so the app falls back cleanly to HTTP polling.
 */
export function getEcho() {
  const key = import.meta.env.VITE_REVERB_APP_KEY;
  if (!key) return null;

  if (echoInstance) return echoInstance;

  window.Pusher = Pusher;

  const apiBase = (import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api").replace(/\/+$/, "");

  echoInstance = new Echo({
    broadcaster: "reverb",
    key,
    wsHost: import.meta.env.VITE_REVERB_HOST || window.location.hostname,
    wsPort: Number(import.meta.env.VITE_REVERB_PORT || 8080),
    wssPort: Number(import.meta.env.VITE_REVERB_PORT || 443),
    forceTLS: (import.meta.env.VITE_REVERB_SCHEME || "http") === "https",
    enabledTransports: ["ws", "wss"],
    authEndpoint: `${apiBase}/broadcasting/auth`,
    auth: {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
      },
    },
  });

  return echoInstance;
}

export function disconnectEcho() {
  if (echoInstance) {
    echoInstance.disconnect();
    echoInstance = null;
  }
}
