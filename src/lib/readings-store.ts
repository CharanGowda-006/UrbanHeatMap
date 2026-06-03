import { useSyncExternalStore } from "react";
import { ALL_NODES, RVCE_NODE, generateFakeReading } from "./nodes";
import { fetchLatestReading } from "./thingspeak";
import { THINGSPEAK_CONFIG } from "@/config/thingspeak";

export type NodeReading = {
  aqi: number | null;
  temperature: number | null;
  humidity: number | null;
  updatedAt?: string | null;
  source: "live" | "simulated" | "loading" | "error";
  error?: string;
};

type State = Record<string, NodeReading>;

let state: State = (() => {
  const init: State = {};
  for (const n of ALL_NODES) {
    init[n.id] = n.isReal
      ? { aqi: null, temperature: null, humidity: null, source: "loading" }
      : { ...generateFakeReading(n.id), source: "simulated" };
  }
  return init;
})();

const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function setReading(id: string, r: NodeReading) {
  state = { ...state, [id]: r };
  emit();
}

let started = false;
function start() {
  if (started || typeof window === "undefined") return;
  started = true;

  const tickReal = async () => {
    try {
      const r = await fetchLatestReading();
      setReading(RVCE_NODE.id, { ...r, source: "live" });
    } catch (e) {
      setReading(RVCE_NODE.id, {
        ...generateFakeReading(RVCE_NODE.id),
        source: "error",
        error: (e as Error).message,
      });
    }
  };
  tickReal();
  setInterval(tickReal, THINGSPEAK_CONFIG.pollIntervalMs);

  setInterval(() => {
    for (const n of ALL_NODES) {
      if (n.isReal) continue;
      setReading(n.id, { ...generateFakeReading(n.id), source: "simulated" });
    }
  }, 20000);
}

export const readingsStore = {
  get: () => state,
  subscribe: (cb: () => void) => {
    listeners.add(cb);
    start();
    return () => listeners.delete(cb);
  },
};

export function useReadings(): State {
  return useSyncExternalStore(
    readingsStore.subscribe,
    readingsStore.get,
    readingsStore.get,
  );
}
