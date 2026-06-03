export type SensorNode = {
  id: string;
  name: string;
  lat: number;
  lng: number;
  isReal: boolean;
};

// RVCE is the ONE real node — GPS coordinates of RV College of Engineering, Mysore Road
export const RVCE_NODE: SensorNode = {
  id: "rvce",
  name: "RVCE — Mysore Road",
  lat: 12.9237,
  lng: 77.4986,
  isReal: true,
};

// Fake nodes spread across Bengaluru
export const FAKE_NODES: SensorNode[] = [
  { id: "mg-road", name: "MG Road", lat: 12.9756, lng: 77.6050, isReal: false },
  { id: "koramangala", name: "Koramangala", lat: 12.9352, lng: 77.6245, isReal: false },
  { id: "indiranagar", name: "Indiranagar", lat: 12.9784, lng: 77.6408, isReal: false },
  { id: "whitefield", name: "Whitefield", lat: 12.9698, lng: 77.7500, isReal: false },
  { id: "electronic-city", name: "Electronic City", lat: 12.8452, lng: 77.6602, isReal: false },
  { id: "jayanagar", name: "Jayanagar", lat: 12.9250, lng: 77.5938, isReal: false },
  { id: "hebbal", name: "Hebbal", lat: 13.0358, lng: 77.5970, isReal: false },
  { id: "yelahanka", name: "Yelahanka", lat: 13.1007, lng: 77.5963, isReal: false },
  { id: "marathahalli", name: "Marathahalli", lat: 12.9591, lng: 77.6974, isReal: false },
  { id: "btm", name: "BTM Layout", lat: 12.9166, lng: 77.6101, isReal: false },
  { id: "majestic", name: "Majestic", lat: 12.9774, lng: 77.5707, isReal: false },
  { id: "banashankari", name: "Banashankari", lat: 12.9250, lng: 77.5667, isReal: false },
  { id: "malleshwaram", name: "Malleshwaram", lat: 13.0035, lng: 77.5709, isReal: false },
  { id: "jp-nagar", name: "JP Nagar", lat: 12.9081, lng: 77.5831, isReal: false },
  { id: "hsr", name: "HSR Layout", lat: 12.9116, lng: 77.6446, isReal: false },
  { id: "rajajinagar", name: "Rajajinagar", lat: 12.9981, lng: 77.5530, isReal: false },
];

export const ALL_NODES: SensorNode[] = [RVCE_NODE, ...FAKE_NODES];

// Deterministic-ish fake data generator (varies slowly over time)
export function generateFakeReading(seed: string, t = Date.now()) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  const wave = (period: number, phase = 0) =>
    Math.sin(((t / period) + (h % 1000) / 100 + phase));

  const aqi = Math.round(80 + 60 * wave(180000) + (h % 40));
  const temperature = +(26 + 6 * wave(240000, 1) + ((h % 30) / 10)).toFixed(1);
  const humidity = Math.round(55 + 20 * wave(300000, 2));
  return {
    aqi: Math.max(20, Math.min(280, aqi)),
    temperature,
    humidity: Math.max(20, Math.min(95, humidity)),
  };
}

export function aqiColor(aqi: number | null): string {
  if (aqi == null) return "#9ca3af";
  if (aqi <= 50) return "#10b981";   // green - good
  if (aqi <= 100) return "#eab308";  // yellow - moderate
  if (aqi <= 150) return "#f97316";  // orange - unhealthy sensitive
  if (aqi <= 200) return "#ef4444";  // red - unhealthy
  if (aqi <= 300) return "#a21caf";  // purple - very unhealthy
  return "#7f1d1d";                  // maroon - hazardous
}

export function aqiCategory(aqi: number | null): string {
  if (aqi == null) return "Unknown";
  if (aqi <= 50) return "Good";
  if (aqi <= 100) return "Moderate";
  if (aqi <= 150) return "Unhealthy (Sensitive)";
  if (aqi <= 200) return "Unhealthy";
  if (aqi <= 300) return "Very Unhealthy";
  return "Hazardous";
}
