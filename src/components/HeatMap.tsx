/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { loadGoogleMaps } from "@/lib/google-maps-loader";
import { ALL_NODES, RVCE_NODE, aqiCategory, aqiColor, type SensorNode } from "@/lib/nodes";
import { useReadings, type NodeReading } from "@/lib/readings-store";
import { Maximize2, Minimize2 } from "lucide-react";

function buildInfoHtml(node: SensorNode, r: NodeReading) {
  const color = aqiColor(r.aqi);
  const cat = aqiCategory(r.aqi);
  const badge = node.isReal
    ? `<span style="background:#16a34a;color:white;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600">LIVE • RVCE</span>`
    : `<span style="background:#475569;color:white;padding:2px 8px;border-radius:999px;font-size:11px;font-weight:600">SIMULATED</span>`;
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
    </div>
  `;
}

type Props = {
  routes?: { color: string; nodes: SensorNode[]; label: string }[];
  highlightedNodeIds?: string[];
  floating?: boolean;
};

export function HeatMap({ routes = [], highlightedNodeIds = [], floating = false }: Props) {
  const mapEl = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const infoRef = useRef<google.maps.InfoWindow | null>(null);
  const markersRef = useRef<Record<string, google.maps.Marker>>({});
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const readings = useReadings();
  const readingsRef = useRef(readings);
  readingsRef.current = readings;
  const [loadError, setLoadError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(!floating);

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then((g) => {
        if (cancelled || !mapEl.current) return;
        mapRef.current = new g.maps.Map(mapEl.current, {
          center: { lat: 12.9716, lng: 77.5946 },
          zoom: floating ? 10 : 11,
          mapTypeControl: !floating,
          streetViewControl: false,
          fullscreenControl: false,
          gestureHandling: "greedy",
          zoomControl: true,
        });
        infoRef.current = new g.maps.InfoWindow();
      })
      .catch((e) => setLoadError(e.message));
    return () => { cancelled = true; };
  }, [floating]);

  // markers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.google) return;
    const g = window.google;
    const hi = new Set(highlightedNodeIds);

    for (const node of ALL_NODES) {
      const r = readings[node.id];
      const color = aqiColor(r?.aqi ?? null);
      const highlighted = hi.has(node.id);
      let marker = markersRef.current[node.id];
      const icon: google.maps.Symbol = {
        path: g.maps.SymbolPath.CIRCLE,
        scale: highlighted ? 16 : node.isReal ? 13 : 9,
        fillColor: color,
        fillOpacity: 0.95,
        strokeColor: highlighted ? "#2563eb" : node.isReal ? "#0f172a" : "#ffffff",
        strokeWeight: highlighted ? 4 : node.isReal ? 3 : 2,
      };
      if (!marker) {
        marker = new g.maps.Marker({
          map,
          position: { lat: node.lat, lng: node.lng },
          title: node.name,
          icon,
          zIndex: highlighted ? 2000 : node.isReal ? 1000 : 1,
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
        marker.setZIndex(highlighted ? 2000 : node.isReal ? 1000 : 1);
      }
    }
  }, [readings, highlightedNodeIds]);

  // polylines
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.google) return;
    const g = window.google;
    for (const p of polylinesRef.current) p.setMap(null);
    polylinesRef.current = [];
    for (const route of routes) {
      if (route.nodes.length < 2) continue;
      const line = new g.maps.Polyline({
        path: route.nodes.map((n) => ({ lat: n.lat, lng: n.lng })),
        geodesic: true,
        strokeColor: route.color,
        strokeOpacity: 0.9,
        strokeWeight: 5,
        map,
      });
      polylinesRef.current.push(line);
    }
    // fit bounds if a route is shown
    if (routes.length && routes[0].nodes.length >= 2) {
      const bounds = new g.maps.LatLngBounds();
      for (const r of routes) for (const n of r.nodes) bounds.extend({ lat: n.lat, lng: n.lng });
      map.fitBounds(bounds, 60);
    }
  }, [routes]);

  if (floating) {
    return (
      <div
        className={`fixed bottom-4 right-4 z-50 rounded-2xl border border-border bg-card shadow-2xl overflow-hidden transition-all ${
          expanded ? "h-[70vh] w-[55vw] max-w-[820px]" : "h-72 w-96"
        }`}
      >
        <div className="flex items-center justify-between border-b border-border bg-card/95 px-3 py-2 backdrop-blur">
          <div>
            <div className="text-xs font-semibold text-foreground">Live Bengaluru Heat Map</div>
            <div className="text-[10px] text-muted-foreground">
              {ALL_NODES.length} nodes · RVCE live via ThingSpeak
            </div>
          </div>
          <button
            onClick={() => setExpanded((v) => !v)}
            className="rounded-md p-1.5 hover:bg-accent"
            aria-label={expanded ? "Minimise" : "Expand"}
          >
            {expanded ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>
        </div>
        <div className="relative h-[calc(100%-44px)] w-full">
          <div ref={mapEl} className="absolute inset-0" />
          {loadError && (
            <div className="absolute inset-0 flex items-center justify-center bg-background/90 p-4 text-center text-xs text-destructive">
              {loadError}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <div ref={mapEl} className="absolute inset-0" />
      {loadError && (
        <div className="absolute inset-0 flex items-center justify-center bg-background/90">
          <div className="max-w-md rounded-lg border border-destructive/30 bg-card p-6 text-center">
            <p className="text-sm text-destructive">{loadError}</p>
          </div>
        </div>
      )}
    </div>
  );
}
