import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, FlaskConical, ShieldCheck } from "lucide-react";
import { OperationsDashboard } from "@/components/homeshield/operations/OperationsDashboard";

const TITLE = "HomeShield 2050 — Simulação Operacional";
const DESCRIPTION =
  "Simule a smart home HomeShield 2050 em operação: rede segmentada, defesas ativas, ataque controlado, contenção automática, restauração e relatórios.";

export const Route = createFileRoute("/simulacao")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SimulationPage,
});

function SimulationPage() {
  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-50 border-b border-border/70 bg-background/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <Link to="/" className="flex min-w-0 items-center gap-2.5">
            <ShieldCheck className="h-5 w-5 shrink-0 text-cyan" />
            <span className="truncate font-mono text-sm font-semibold tracking-widest text-foreground uppercase">
              HomeShield<span className="text-cyan">_2050</span>
            </span>
          </Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden items-center gap-2 rounded-full border border-amber/45 bg-amber/10 px-3 py-1 font-mono text-[10px] tracking-widest text-amber uppercase sm:inline-flex">
              <FlaskConical className="h-3 w-3" /> ambiente simulado
            </span>
            <Link
              to="/"
              className="inline-flex items-center gap-2 rounded-md border border-border px-3 py-2 font-mono text-[10px] tracking-wide text-muted-foreground uppercase transition-colors hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Documentação
            </Link>
          </div>
        </div>
      </header>
      <OperationsDashboard />
    </div>
  );
}
