import { useMemo, useState } from "react";
import { ALL_NODES, RVCE_NODE, aqiColor, aqiCategory } from "@/lib/nodes";
import { useReadings } from "@/lib/readings-store";
import { computeAllRoutes, type RouteResult } from "@/lib/routing";
import { HeatMap } from "@/components/HeatMap";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as RTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ArrowRight, Activity, Thermometer, Wind, Clock, Route as RouteIcon, Shield, Zap, Sparkles } from "lucide-react";

const ROUTE_COLORS = {
  fastest: "#3b82f6",
  healthy: "#10b981",
  balanced: "#a855f7",
} as const;

const ROUTE_LABELS = {
  fastest: "Shortest",
  healthy: "Healthiest",
  balanced: "Balanced",
} as const;

export function Dashboard() {
  const readings = useReadings();
  const [fromId, setFromId] = useState<string>(RVCE_NODE.id);
  const [toId, setToId] = useState<string>("mg-road");
  const [selectedMode, setSelectedMode] = useState<"fastest" | "healthy" | "balanced">("healthy");

  const routes = useMemo(
    () => computeAllRoutes(fromId, toId, readings),
    [fromId, toId, readings],
  );

  const selected = routes[selectedMode];
  const fastest = routes.fastest;

  // Per-node AQI/temp along selected route (for line chart)
  const routeChartData = useMemo(() => {
    if (!selected) return [];
    return selected.nodes.map((n, i) => ({
      step: i === 0 ? "Start" : i === selected.nodes.length - 1 ? "End" : n.name.split(" ")[0],
      name: n.name,
      aqi: readings[n.id]?.aqi ?? 0,
      temp: readings[n.id]?.temperature ?? 0,
    }));
  }, [selected, readings]);

  const compareData = useMemo(() => {
    const order: (keyof typeof routes)[] = ["fastest", "balanced", "healthy"];
    return order
      .filter((k) => routes[k])
      .map((k) => {
        const r = routes[k]!;
        return {
          name: ROUTE_LABELS[k],
          Distance: +r.distanceKm.toFixed(2),
          "Time (min)": +r.timeMin.toFixed(1),
          "Avg AQI": +r.avgAqi.toFixed(0),
          Exposure: +r.exposureScore.toFixed(0),
          color: ROUTE_COLORS[k],
        };
      });
  }, [routes]);

  const improvement = useMemo(() => {
    if (!selected || !fastest) return null;
    const expSaved = fastest.exposureScore - selected.exposureScore;
    const expPct = fastest.exposureScore > 0 ? (expSaved / fastest.exposureScore) * 100 : 0;
    const timeExtra = selected.timeMin - fastest.timeMin;
    const distExtra = selected.distanceKm - fastest.distanceKm;
    return { expSaved, expPct, timeExtra, distExtra };
  }, [selected, fastest]);

  const mapRoutes = useMemo(
    () =>
      Object.entries(routes)
        .filter(([, r]) => r)
        .map(([k, r]) => ({
          color: ROUTE_COLORS[k as keyof typeof ROUTE_COLORS],
          nodes: r!.nodes,
          label: ROUTE_LABELS[k as keyof typeof ROUTE_LABELS],
        })),
    [routes],
  );

  const highlighted = useMemo(() => [fromId, toId], [fromId, toId]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-blue-50/40 pb-24">
      {/* Header */}
      <header className="border-b border-border bg-white/80 backdrop-blur-sm sticky top-0 z-30">
        <div className="mx-auto max-w-7xl px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-emerald-600" />
              AirRoute — Health-Aware Navigation
            </h1>
            <p className="text-xs text-muted-foreground">
              Smart routing through Bengaluru that minimises AQI & heat exposure
            </p>
          </div>
          <LiveBadge />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-8 space-y-8">
        {/* Route picker */}
        <section className="rounded-2xl bg-white border border-border shadow-sm p-6">
          <div className="flex items-center gap-2 mb-4">
            <RouteIcon className="h-4 w-4 text-slate-600" />
            <h2 className="font-semibold text-slate-900">Plan your trip</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr_auto] gap-4 items-end">
            <NodeSelect label="From" value={fromId} onChange={setFromId} exclude={toId} />
            <ArrowRight className="hidden md:block h-5 w-5 text-slate-400 mb-3" />
            <NodeSelect label="To" value={toId} onChange={setToId} exclude={fromId} />
            <button
              onClick={() => { const t = fromId; setFromId(toId); setToId(t); }}
              className="h-10 rounded-lg border border-border bg-white px-4 text-sm font-medium hover:bg-slate-50"
            >
              Swap
            </button>
          </div>
        </section>

        {/* Route comparison cards */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {(["fastest", "balanced", "healthy"] as const).map((mode) => {
            const r = routes[mode];
            const active = selectedMode === mode;
            return (
              <button
                key={mode}
                onClick={() => setSelectedMode(mode)}
                className={`text-left rounded-2xl border p-5 transition-all ${
                  active ? "shadow-lg" : "border-border bg-white hover:shadow-md"
                }`}
                style={
                  active
                    ? {
                        borderColor: ROUTE_COLORS[mode],
                        boxShadow: `0 0 0 2px ${ROUTE_COLORS[mode]}40, 0 10px 25px -10px ${ROUTE_COLORS[mode]}60`,
                        background: `linear-gradient(135deg, ${ROUTE_COLORS[mode]}10, white)`,
                      }
                    : undefined
                }
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="h-3 w-3 rounded-full" style={{ background: ROUTE_COLORS[mode] }} />
                    <span className="font-semibold text-slate-900">{ROUTE_LABELS[mode]}</span>
                  </div>
                  {mode === "healthy" && <Shield className="h-4 w-4 text-emerald-600" />}
                  {mode === "fastest" && <Zap className="h-4 w-4 text-blue-600" />}
                </div>
                {r ? (
                  <div className="space-y-1.5">
                    <Row icon={<Clock className="h-3.5 w-3.5" />} label="Time" value={`${r.timeMin.toFixed(0)} min`} />
                    <Row icon={<RouteIcon className="h-3.5 w-3.5" />} label="Distance" value={`${r.distanceKm.toFixed(1)} km`} />
                    <Row icon={<Wind className="h-3.5 w-3.5" />} label="Avg AQI" value={`${r.avgAqi.toFixed(0)} · ${aqiCategory(r.avgAqi)}`} valueColor={aqiColor(r.avgAqi)} />
                    <Row icon={<Thermometer className="h-3.5 w-3.5" />} label="Avg Temp" value={`${r.avgTemp.toFixed(1)} °C`} />
                    <Row icon={<Activity className="h-3.5 w-3.5" />} label="Exposure score" value={r.exposureScore.toFixed(0)} />
                    <div className="text-[11px] text-muted-foreground mt-2">{r.nodes.length} waypoints</div>
                  </div>
                ) : (
                  <div className="text-xs text-muted-foreground">No path</div>
                )}
              </button>
            );
          })}
        </section>

        {/* Impact summary */}
        {improvement && selected && fastest && (
          <section
            className="rounded-2xl border p-6"
            style={{
              borderColor: improvement.expPct > 0 ? "#10b98140" : "#e2e8f0",
              background: improvement.expPct > 0
                ? "linear-gradient(135deg, #ecfdf5, #ffffff)"
                : "white",
            }}
          >
            <div className="flex items-start gap-4 flex-wrap">
              <div className="flex-1 min-w-[200px]">
                <div className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Impact of your choice</div>
                <div className="text-2xl font-bold text-slate-900">
                  {improvement.expPct > 0
                    ? `You reduce exposure by ${improvement.expPct.toFixed(0)}%`
                    : improvement.expPct < 0
                    ? `${Math.abs(improvement.expPct).toFixed(0)}% more exposure than shortest`
                    : "Same exposure as shortest route"}
                </div>
                <p className="text-sm text-muted-foreground mt-1">
                  vs. the shortest path. Trade-off:{" "}
                  <strong>{improvement.timeExtra >= 0 ? "+" : ""}{improvement.timeExtra.toFixed(0)} min</strong>,{" "}
                  <strong>{improvement.distExtra >= 0 ? "+" : ""}{improvement.distExtra.toFixed(1)} km</strong>
                </p>
              </div>
              <div className="flex gap-3">
                <Stat label="Exposure saved" value={improvement.expSaved.toFixed(0)} accent="#10b981" />
                <Stat label="Selected" value={ROUTE_LABELS[selectedMode]} />
              </div>
            </div>
          </section>
        )}

        {/* Charts */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card title="Route comparison">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={compareData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <RTooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="Time (min)" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Avg AQI" fill="#f97316" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Exposure" fill="#10b981" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card title={`AQI & Temperature along ${ROUTE_LABELS[selectedMode]} route`}>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={routeChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="step" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={60} />
                  <YAxis yAxisId="aqi" tick={{ fontSize: 12 }} />
                  <YAxis yAxisId="temp" orientation="right" tick={{ fontSize: 12 }} />
                  <RTooltip />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line yAxisId="aqi" type="monotone" dataKey="aqi" stroke="#f97316" strokeWidth={2} dot={{ r: 4 }} />
                  <Line yAxisId="temp" type="monotone" dataKey="temp" stroke="#ef4444" strokeWidth={2} dot={{ r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </section>

        {/* Waypoint list */}
        {selected && (
          <Card title={`${ROUTE_LABELS[selectedMode]} route — ${selected.nodes.length} stops`}>
            <ol className="space-y-2">
              {selected.nodes.map((n, i) => {
                const r = readings[n.id];
                return (
                  <li
                    key={n.id}
                    className="flex items-center gap-3 rounded-lg border border-border bg-white px-3 py-2"
                  >
                    <div
                      className="h-8 w-8 rounded-full flex items-center justify-center text-white text-xs font-bold"
                      style={{ background: aqiColor(r?.aqi ?? null) }}
                    >
                      {i + 1}
                    </div>
                    <div className="flex-1">
                      <div className="font-medium text-sm text-slate-900">{n.name}</div>
                      <div className="text-[11px] text-muted-foreground">
                        {n.lat.toFixed(4)}, {n.lng.toFixed(4)} {n.isReal && "· LIVE"}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs"><span className="font-semibold">{r?.aqi ?? "—"}</span> AQI</div>
                      <div className="text-xs text-muted-foreground">{r?.temperature ?? "—"}°C</div>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>
        )}
      </main>

      <HeatMap routes={mapRoutes} highlightedNodeIds={highlighted} floating />
    </div>
  );
}

function NodeSelect({
  label, value, onChange, exclude,
}: { label: string; value: string; onChange: (v: string) => void; exclude?: string }) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-slate-600 mb-1.5 block">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-10 w-full rounded-lg border border-border bg-white px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
      >
        {ALL_NODES.filter((n) => n.id !== exclude).map((n) => (
          <option key={n.id} value={n.id}>
            {n.name}{n.isReal ? " (LIVE)" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

function Row({ icon, label, value, valueColor }: { icon: React.ReactNode; label: string; value: string; valueColor?: string }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="flex items-center gap-1.5 text-muted-foreground">{icon}{label}</span>
      <span className="font-semibold" style={valueColor ? { color: valueColor } : undefined}>{value}</span>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl bg-white border border-border shadow-sm p-6">
      <h3 className="text-sm font-semibold text-slate-900 mb-4">{title}</h3>
      {children}
    </div>
  );
}

function Stat({ label, value, accent }: { label: string; value: string; accent?: string }) {
  return (
    <div className="rounded-xl border border-border bg-white px-4 py-3 text-center">
      <div className="text-xs text-muted-foreground">{label}</div>
      <div className="text-lg font-bold" style={accent ? { color: accent } : undefined}>{value}</div>
    </div>
  );
}

function LiveBadge() {
  const readings = useReadings();
  const r = readings[RVCE_NODE.id];
  const ok = r?.source === "live";
  const loading = r?.source === "loading";
  return (
    <div className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs">
      <span
        className={`h-2 w-2 rounded-full ${
          ok ? "animate-pulse bg-emerald-500" : loading ? "bg-amber-500" : "bg-rose-500"
        }`}
      />
      <span className="font-medium text-slate-700">
        {ok ? `RVCE · ${r?.temperature ?? "—"}°C · AQI ${r?.aqi ?? "—"}` : loading ? "Connecting…" : "Demo data"}
      </span>
    </div>
  );
}
