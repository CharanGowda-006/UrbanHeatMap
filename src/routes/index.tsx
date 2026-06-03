import { createFileRoute } from "@tanstack/react-router";
import { HeatMap } from "@/components/HeatMap";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Bengaluru Urban Heat & AQI Map" },
      {
        name: "description",
        content:
          "Live IoT-driven urban heat & air quality map of Bengaluru. Real-time data from RVCE sensor node via ThingSpeak.",
      },
      { property: "og:title", content: "Bengaluru Urban Heat & AQI Map" },
      {
        property: "og:description",
        content: "Live IoT-driven urban heat & air quality map of Bengaluru.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  return <HeatMap />;
}
