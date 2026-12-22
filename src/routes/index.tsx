import { createFileRoute } from "@tanstack/react-router";
import { SolPulseApp } from "@/components/solpulse/app";

export const Route = createFileRoute("/")({ component: SolPulseApp });
