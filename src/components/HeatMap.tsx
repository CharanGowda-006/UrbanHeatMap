/// <reference types="google.maps" />
import { useEffect, useMemo, useRef, useState } from "react";
import { loadGoogleMaps } from "@/lib/google-maps-loader";
import { ALL_NODES, RVCE_NODE, aqiCategory, aqiColor, generateFakeReading, type SensorNode } from "@/lib/nodes";
import { fetchLatestReading, type LiveReading } from "@/lib/thingspeak";
import { THINGSPEAK_CONFIG } from "@/config/thingspeak";

type NodeReading = {
  aqi: number | null;
  temperature: number | null;
  humidity: number | null;
  updatedAt?: string | null;
  source: "live" | "simulated" | "loading" | "error";
  error?: string;
};

function buildInfoHtml(node: SensorNode, r: NodeReading) {
  const color = aqiColor(r.aqi);
  const cat = aqiCategory(r.aqi);
  const badge = node.isReal
    ? `<span style="background:#16a34a;color:white;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600">LIVE • RVCE</span>`
    : `<span style="background:#475569;color:white;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600">SIMULATED</span>`;
  const stale = r.source === "error"
    ? `<div style="color:#dc2626;font-size:11px;margin-top:6px">⚠ ${r.error ?? "Fetch failed"}</div>`
    : "";
  const ts = r.updatedAt ? new Date(r.updatedAt).toLocaleTimeString() : "—";
  return `
    <div style="font-family:system-ui,sans-serif;min-width:220px;padding:4px 2px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">
        <strong style="font-size:14px;color:#0f172a">${node.name}</strong>
        ${badge}
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <div style="background:${color};color:white;padding:8px;border-radius:8px">
          <div style="font-size:10px;opacity:.9;text-transform:uppercase;letter-spacing:.5px">AQI</div>
          <div style="font-size:20px;font-weight:700;line-height:1">${r.aqi ?? "—"}</div>
          <div style="font-size:10px;margin-top:2px">${cat}</div>
        </div>
        <div style="background:#f1f5f9;padding:8px;border-radius:8px;color:#0f172a">
          <div style="font-size:10px;opacity:.7;text-transform:uppercase;letter-spacing:.5px">Temp</div>
          <div style="font-size:20px;font-weight:700;line-height:1">${r.temperature ?? "—"}°C</div>
          <div style="font-size:10px;margin-top:2px">Humidity ${r.humidity ?? "—"}%</div>
        </div>
      </div>
      <div style="font-size:10px;color:#64748b;margin-top:8px;display:flex;justify-content:space-between">
        <span>${node.lat.toFixed(4)}, ${node.lng.toFixed(4)}</span>
        <span>Updated ${ts}</span>
      </div>
      ${stale}
    </div>
  `;
}

export function HeatMap() {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const infoRef = useRef<google.maps.InfoWindow | null>(null);
  const markersRef = useRef<Record<string, google.maps.Marker>>({});
  const [readings, setReadings] = useState<Record<string, NodeReading>>(() => {
    const init: Record<string, NodeReading> = {};
    for (const n of ALL_NODES) {
      init[n.id] = n.isReal
        ? { aqi: null, temperature: null, humidity: null, source: "loading" }
        : { ...generateFakeReading(n.id), source: "simulated" };
    }
    return init;
  });
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then((g) => {
        if (cancelled || !mapEl.current) return;
        mapRef.current = new g.maps.Map(mapEl.current, {
          center: { lat: 12.9716, lng: 77.5946 },
          zoom: 11,
          mapTypeControl: true,
          streetViewControl: false,
          fullscreenControl: true,
          gestureHandling: "greedy",
        });
        infoRef.current = new g.maps.InfoWindow();
      })
      .catch((e) => setLoadError(e.message));
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      try {
        const r: LiveReading = await fetchLatestReading();
        if (!alive) return;
        setReadings((prev) => ({
          ...prev,
          [RVCE_NODE.id]: { ...r, source: "live" },
        }));
      } catch (e) {
        if (!alive) return;
        setReadings((prev) => ({
          ...prev,
          [RVCE_NODE.id]: {
            ...generateFakeReading(RVCE_NODE.id),
            source: "error",
            error: (e as Error).message + " (showing demo data)",
          },
        }));
      }
    };
    tick();
    const id = setInterval(tick, THINGSPEAK_CONFIG.pollIntervalMs);
    return () => { alive = false; clearInterval(id); };
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      setReadings((prev) => {
        const next = { ...prev };
        for (const n of ALL_NODES) {
          if (n.isReal) continue;
          next[n.id] = { ...generateFakeReading(n.id), source: "simulated" };
        }
        return next;
      });
    }, 20000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.google) return;
    const g = window.google;

    for (const node of ALL_NODES) {
      const r = readings[node.id];
      const color = aqiColor(r?.aqi ?? null);
      let marker = markersRef.current[node.id];
      const icon: google.maps.Symbol = {
        path: g.maps.SymbolPath.CIRCLE,
        scale: node.isReal ? 14 : 10,
        fillColor: color,
        fillOpacity: 0.95,
        strokeColor: node.isReal ? "#0f172a" : "#ffffff",
        strokeWeight: node.isReal ? 3 : 2,
      };
      if (!marker) {
        marker = new g.maps.Marker({
          map,
          position: { lat: node.lat, lng: node.lng },
          title: node.name,
          icon,
          zIndex: node.isReal ? 1000 : 1,
          animation: node.isReal ? g.maps.Animation.DROP : undefined,
        });
        const open = () => {
          const cur = readingsRef.current[node.id];
          infoRef.current?.setContent(buildInfoHtml(node, cur));
          infoRef.current?.open({ map, anchor: marker! });
        };
        marker.addListener("mouseover", open);
        marker.addListener("click", open);
        markersRef.current[node.id] = marker;
      } else {
        marker.setIcon(icon);
      }
    }
  }, [readings]);

  const readingsRef = useRef(readings);
  readingsRef.current = readings;

  const rvceReading = readings[RVCE_NODE.id];

  return (
    <div className="relative h-screen w-screen">
      <div ref={mapEl} className="absolute inset-0" />
      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/90">
          <div className="max-w-md rounded-lg border border-destructive/30 bg-card p-6 text-center">
            <h2 className="font-semibold text-destructive">Map failed to load</h2>
            <p className="mt-2 text-sm text-muted-foreground">{loadError}</p>
          </div>
        </div>
      )}

      <div className="pointer-events-none absolute left-4 top-4 right-4 flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto rounded-xl bg-card/95 px-4 py-3 shadow-lg backdrop-blur">
          <h1 className="text-lg font-bold text-foreground">Bengaluru Urban Heat & AQI Map</h1>
          <p className="text-xs text-muted-foreground">
            IoT-driven sensor network · Live data from RVCE node via ThingSpeak
          </p>
        </div>
        <LiveBadge reading={rvceReading} />
      </div>

      <div className="absolute bottom-4 left-4 rounded-xl bg-card/95 p-3 shadow-lg backdrop-blur">
        <div className="mb-2 text-xs font-semibold text-foreground">AQI Scale</div>
        <div className="space-y-1 text-xs">
          {[
            { c: "#10b981", l: "0–50 Good" },
            { c: "#eab308", l: "51–100 Moderate" },
            { c: "#f97316", l: "101–150 Sensitive" },
            { c: "#ef4444", l: "151–200 Unhealthy" },
            { c: "#a21caf", l: "201–300 Very Unhealthy" },
            { c: "#7f1d1d", l: "300+ Hazardous" },
          ].map((x) => (
            <div key={x.l} className="flex items-center gap-2">
              <span className="h-3 w-3 rounded-full" style={{ background: x.c }} />
              <span className="text-muted-foreground">{x.l}</span>
            </div>
          ))}
        </div>
        <div className="mt-3 border-t pt-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <span className="h-3 w-3 rounded-full border-2 border-foreground bg-emerald-500" />
            <span>Real node (RVCE)</span>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full border border-white bg-orange-500" />
            <span>Simulated node</span>
          </div>
        </div>
      </div>

      <div className="absolute bottom-4 right-4 rounded-xl bg-card/95 px-3 py-2 text-xs text-muted-foreground shadow-lg backdrop-blur">
        Hover a node to view AQI, temperature & humidity
      </div>
    </div>
  );
}

function LiveBadge({ reading }: { reading: NodeReading | undefined }) {
  const ok = reading?.source === "live";
  const loading = reading?.source === "loading";
  return (
    <div className="pointer-events-auto flex items-center gap-2 rounded-xl bg-card/95 px-3 py-2 shadow-lg backdrop-blur">
      <span
        className={`h-2.5 w-2.5 rounded-full ${
          ok ? "animate-pulse bg-emerald-500" : loading ? "bg-amber-500" : "bg-rose-500"
        }`}
      />
      <span className="text-xs font-medium text-foreground">
        {ok
          ? `RVCE Live · ${reading?.temperature ?? "—"}°C · AQI ${reading?.aqi ?? "—"}`
          : loading
          ? "Connecting to ThingSpeak…"
          : "ThingSpeak offline — demo data"}
      </span>
    </div>
  );
}

void useMemo;
