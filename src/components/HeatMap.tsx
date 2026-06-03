/// <reference types="google.maps" />
import { useEffect, useRef, useState } from "react";
import { ALL_NODES, RVCE_NODE, aqiCategory, aqiColor, type SensorNode } from "@/lib/nodes";
import { useReadings, type NodeReading } from "@/lib/readings-store";
import { Maximize2, Minimize2 } from "lucide-react";
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

// Fix generic Leaflet icon missing issues in React
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png",
  iconUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png",
  shadowUrl: "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png",
});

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

// Component to dynamically fit bounds of route polylines
function FitBounds({ routes }: { routes: Props["routes"] }) {
  const map = useMap();
  useEffect(() => {
    if (routes && routes.length > 0 && routes[0].nodes.length >= 2) {
      const bounds = L.latLngBounds([]);
      for (const r of routes) {
        for (const n of r.nodes) {
          bounds.extend([n.lat, n.lng]);
        }
      }
      map.fitBounds(bounds, { padding: [50, 50] });
    }
  }, [routes, map]);
  return null;
}

export function HeatMap({ routes = [], highlightedNodeIds = [], floating = false }: Props) {
  const readings = useReadings();
  const [expanded, setExpanded] = useState(!floating);

  const hiSet = new Set(highlightedNodeIds);

  const MapContent = (
    <MapContainer
      center={[12.9716, 77.5946]}
      zoom={floating ? 10 : 11}
      zoomControl={true}
      scrollWheelZoom={!floating}
      className="absolute inset-0 h-full w-full z-0"
    >
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>'
      />

      {ALL_NODES.map((node) => {
        const r = readings[node.id];
        const color = aqiColor(r?.aqi ?? null);
        const isHighlighted = hiSet.has(node.id);
        
        const size = isHighlighted ? 24 : node.isReal ? 20 : 14;
        const borderWidth = isHighlighted ? 4 : node.isReal ? 3 : 2;
        const borderColor = isHighlighted ? "#2563eb" : node.isReal ? "#0f172a" : "#ffffff";
        const zIndexOffset = isHighlighted ? 2000 : node.isReal ? 1000 : 1;

        const customMarkerIcon = L.divIcon({
          html: `<div style="
            width: ${size}px; height: ${size}px;
            background-color: ${color};
            border: ${borderWidth}px solid ${borderColor};
            border-radius: 50%;
            opacity: 0.95;
            box-sizing: border-box;
          "></div>`,
          className: "",
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });

        return (
          <Marker
            key={node.id}
            position={[node.lat, node.lng]}
            icon={customMarkerIcon}
            zIndexOffset={zIndexOffset}
          >
            <Popup>
              <div dangerouslySetInnerHTML={{ __html: buildInfoHtml(node, r) }} />
            </Popup>
          </Marker>
        );
      })}

      {routes.map((route, i) => (
        <Polyline
          key={i}
          positions={route.nodes.map((n) => [n.lat, n.lng])}
          pathOptions={{ color: route.color, weight: 5, opacity: 0.9 }}
        />
      ))}

      <FitBounds routes={routes} />
    </MapContainer>
  );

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
          {MapContent}
        </div>
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      {MapContent}
    </div>
  );
}
