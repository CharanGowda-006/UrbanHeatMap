import { ALL_NODES, type SensorNode } from "./nodes";
import type { NodeReading } from "./readings-store";

export type Edge = { to: string; km: number };
export type Graph = Record<string, Edge[]>;

// Haversine distance in km
export function haversine(a: SensorNode, b: SensorNode): number {
  const R = 6371;
  const toRad = (x: number) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// Build graph: each node connects to K nearest neighbours
const K = 4;
export const GRAPH: Graph = (() => {
  const g: Graph = {};
  for (const n of ALL_NODES) {
    const dists = ALL_NODES.filter((m) => m.id !== n.id)
      .map((m) => ({ to: m.id, km: haversine(n, m) }))
      .sort((a, b) => a.km - b.km)
      .slice(0, K);
    g[n.id] = dists;
  }
  // ensure symmetric
  for (const [id, edges] of Object.entries(g)) {
    for (const e of edges) {
      if (!g[e.to].some((x) => x.to === id)) g[e.to].push({ to: id, km: e.km });
    }
  }
  return g;
})();

export const NODE_BY_ID: Record<string, SensorNode> = Object.fromEntries(
  ALL_NODES.map((n) => [n.id, n]),
);

export type RouteMode = "fastest" | "healthy" | "balanced";

function edgeCost(
  a: string,
  b: string,
  km: number,
  readings: Record<string, NodeReading>,
  mode: RouteMode,
) {
  const ra = readings[a];
  const rb = readings[b];
  const aqi = ((ra?.aqi ?? 80) + (rb?.aqi ?? 80)) / 2;
  const temp = ((ra?.temperature ?? 28) + (rb?.temperature ?? 28)) / 2;
  const aqiPenalty = Math.max(0, (aqi - 50) / 80);
  const tempPenalty = Math.max(0, (temp - 28) / 8);
  const health = aqiPenalty + tempPenalty;
  if (mode === "fastest") return km;
  if (mode === "healthy") return km * (1 + 2.0 * health);
  return km * (1 + 0.8 * health);
}

export type RouteResult = {
  mode: RouteMode;
  nodes: SensorNode[];
  distanceKm: number;
  timeMin: number; // assuming avg speed
  avgAqi: number;
  avgTemp: number;
  exposureScore: number; // health risk index
};

const SPEED_KMH = 25; // mixed transit

export function dijkstra(
  fromId: string,
  toId: string,
  readings: Record<string, NodeReading>,
  mode: RouteMode,
): RouteResult | null {
  const dist: Record<string, number> = {};
  const prev: Record<string, string | null> = {};
  const visited = new Set<string>();
  for (const id of Object.keys(GRAPH)) {
    dist[id] = Infinity;
    prev[id] = null;
  }
  dist[fromId] = 0;
  const queue = new Set(Object.keys(GRAPH));
  while (queue.size) {
    let u: string | null = null;
    let best = Infinity;
    for (const id of queue) if (dist[id] < best) { best = dist[id]; u = id; }
    if (u === null || best === Infinity) break;
    queue.delete(u);
    visited.add(u);
    if (u === toId) break;
    for (const e of GRAPH[u]) {
      if (visited.has(e.to)) continue;
      const alt = dist[u] + edgeCost(u, e.to, e.km, readings, mode);
      if (alt < dist[e.to]) {
        dist[e.to] = alt;
        prev[e.to] = u;
      }
    }
  }
  if (dist[toId] === Infinity) return null;

  const pathIds: string[] = [];
  let cur: string | null = toId;
  while (cur) { pathIds.unshift(cur); cur = prev[cur]; }
  const nodes = pathIds.map((id) => NODE_BY_ID[id]);

  let distanceKm = 0;
  let aqiAcc = 0;
  let tempAcc = 0;
  let exposure = 0;
  for (let i = 0; i < nodes.length - 1; i++) {
    const a = nodes[i];
    const b = nodes[i + 1];
    const km = haversine(a, b);
    distanceKm += km;
    const aqi = ((readings[a.id]?.aqi ?? 80) + (readings[b.id]?.aqi ?? 80)) / 2;
    const temp = ((readings[a.id]?.temperature ?? 28) + (readings[b.id]?.temperature ?? 28)) / 2;
    aqiAcc += aqi * km;
    tempAcc += temp * km;
    const minutes = (km / SPEED_KMH) * 60;
    exposure += (aqi / 50 + Math.max(0, temp - 25) / 5) * minutes;
  }
  const avgAqi = distanceKm > 0 ? aqiAcc / distanceKm : 0;
  const avgTemp = distanceKm > 0 ? tempAcc / distanceKm : 0;
  const timeMin = (distanceKm / SPEED_KMH) * 60;
  return {
    mode,
    nodes,
    distanceKm,
    timeMin,
    avgAqi,
    avgTemp,
    exposureScore: exposure,
  };
}

export function computeAllRoutes(
  fromId: string,
  toId: string,
  readings: Record<string, NodeReading>,
) {
  return {
    fastest: dijkstra(fromId, toId, readings, "fastest"),
    healthy: dijkstra(fromId, toId, readings, "healthy"),
    balanced: dijkstra(fromId, toId, readings, "balanced"),
  };
}
