import { createFileRoute } from "@tanstack/react-router";
import { Dashboard } from "@/components/Dashboard";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AirRoute — Health-Aware Navigation for Bengaluru" },
      {
        name: "description",
        content:
          "Smart routing across Bengaluru that minimises AQI and heat exposure. Live IoT data from RVCE.",
      },
    ],
  }),
  component: Index,
});

function Index() {
  return <Dashboard />;
}
