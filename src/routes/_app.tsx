import { createFileRoute } from "@tanstack/react-router";
import { SolPulseApp } from "@/components/solpulse/app";

// One app for every address below it: it reads the address itself, so moving between its pages
// keeps the live feed, the search and the filters.
export const Route = createFileRoute("/_app")({ component: SolPulseApp });
