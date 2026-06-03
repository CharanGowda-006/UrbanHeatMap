import { Loader } from "@googlemaps/js-api-loader";

/// <reference types="google.maps" />
// Singleton loader for Google Maps JS API
let loadPromise: Promise<typeof google> | null = null;

declare global {
  interface Window {
    __initGoogleMaps?: () => void;
    google: typeof google;
  }
}

export function loadGoogleMaps(): Promise<typeof google> {
  if (typeof window === "undefined") return Promise.reject(new Error("SSR"));
  if (window.google?.maps) return Promise.resolve(window.google);
  if (loadPromise) return loadPromise;

  const key = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_BROWSER_KEY;
  const channel = import.meta.env.VITE_LOVABLE_CONNECTOR_GOOGLE_MAPS_TRACKING_ID;
  if (!key) return Promise.reject(new Error("Missing Google Maps browser key"));

  const loader = new Loader({
    apiKey: key,
    version: "weekly",
    ...(channel ? { channel } : {}),
  });

  loadPromise = loader.load().then(() => window.google).catch((err) => {
    loadPromise = null;
    throw new Error("Failed to load Google Maps: " + err.message);
  });
  
  return loadPromise;
}
