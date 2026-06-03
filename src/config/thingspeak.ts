/**
 * ThingSpeak configuration for the REAL node at RVCE.
 *
 * HOW TO CONNECT YOUR THINGSPEAK CHANNEL:
 * 1. Go to https://thingspeak.com/channels/<your-channel-id>
 * 2. Copy the Channel ID below.
 * 3. If your channel is private, paste the Read API Key as well.
 * 4. Map fieldN to the metric your sensor uploads (temperature, aqi, humidity).
 *
 * The app fetches:
 *   GET https://api.thingspeak.com/channels/<channelId>/feeds.json?results=1[&api_key=...]
 *
 * No backend/secret needed — ThingSpeak read endpoint is CORS-enabled and
 * works directly from the browser.
 */
export const THINGSPEAK_CONFIG = {
  // 🔧 REPLACE with your channel ID
  channelId: "3398134",
  // Leave empty "" if your channel is public
  readApiKey: "9M21B1XQ04OANHG0",
  // Which ThingSpeak field maps to which metric
  fieldMap: {
    temperature: "field1",
    aqi: "field2",
    humidity: "field3",
  } as const,
  // How often to poll (ms)
  pollIntervalMs: 15000,
};

export type ThingSpeakFeed = {
  created_at: string;
  entry_id: number;
  field1?: string | null;
  field2?: string | null;
  field3?: string | null;
  field4?: string | null;
  field5?: string | null;
  field6?: string | null;
  field7?: string | null;
  field8?: string | null;
};

export type ThingSpeakResponse = {
  channel: { id: number; name: string; latitude?: string; longitude?: string };
  feeds: ThingSpeakFeed[];
};
