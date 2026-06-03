import { THINGSPEAK_CONFIG, type ThingSpeakResponse } from "@/config/thingspeak";

export type LiveReading = {
  temperature: number | null;
  aqi: number | null;
  humidity: number | null;
  updatedAt: string | null;
};

export async function fetchLatestReading(): Promise<LiveReading> {
  const { channelId, readApiKey, fieldMap } = THINGSPEAK_CONFIG;
  const params = new URLSearchParams({ results: "1" });
  if (readApiKey) params.set("api_key", readApiKey);
  const url = `https://api.thingspeak.com/channels/${channelId}/feeds.json?${params}`;

  const res = await fetch(url);
  if (!res.ok) throw new Error(`ThingSpeak ${res.status}`);
  const data = (await res.json()) as ThingSpeakResponse;
  const feed = data.feeds?.[0];
  const num = (v: string | null | undefined) =>
    v == null || v === "" || isNaN(Number(v)) ? null : Number(v);

  return {
    temperature: num(feed?.[fieldMap.temperature as keyof typeof feed] as string | undefined),
    aqi: num(feed?.[fieldMap.aqi as keyof typeof feed] as string | undefined),
    humidity: num(feed?.[fieldMap.humidity as keyof typeof feed] as string | undefined),
    updatedAt: feed?.created_at ?? null,
  };
}
