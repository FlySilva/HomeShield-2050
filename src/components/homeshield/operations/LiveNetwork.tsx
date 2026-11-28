import { useState } from "react";
import {
  Cpu,
  Globe,
  HardDriveDownload,
  Monitor,
  Server,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { topologyNodes, type NodeId } from "@/data/homeshield";
import type { SimulationPhase } from "@/lib/homeshield-simulation";
import { cn } from "@/lib/utils";

const icons: Record<NodeId, typeof Globe> = {
  internet: Globe,
  firewall: ShieldCheck,
  server: Server,
  iot: Cpu,
  pc: Monitor,
  backup: HardDriveDownload,
  kali: Terminal,
};

const positions: Record<NodeId, { x: number; y: number }> = {
  internet: { x: 500, y: 48 },
  firewall: { x: 500, y: 166 },
  server: { x: 500, y: 286 },
  iot: { x: 110, y: 425 },
  pc: { x: 365, y: 425 },
  backup: { x: 635, y: 425 },
  kali: { x: 890, y: 425 },
};

const links: Array<{ from: NodeId; to: NodeId }> = [
  { from: "internet", to: "firewall" },
  { from: "firewall", to: "server" },
  { from: "server", to: "iot" },
  { from: "server", to: "pc" },
  { from: "server", to: "backup" },
  { from: "server", to: "kali" },
];

const zoneStyles: Record<string, string> = {
  externa: "border-border text-muted-foreground",
  perimetro: "border-cyan/50 text-cyan",
  core: "border-violet/50 text-violet",
  isolada: "border-amber/50 text-amber",
  confiavel: "border-success/50 text-success",
  lab: "border-danger/50 text-danger",
};

function getNodeStatus(
  id: NodeId,
  phase: SimulationPhase,
): {
  label: string;
  className: string;
} {
  if ((id === "kali" || id === "iot") && (phase === "attack" || phase === "detected")) {
    return { label: id === "kali" ? "atacando" : "comprometido", className: "text-danger" };
  }
  if ((id === "kali" || id === "iot") && phase === "contained") {
    return { label: "quarentena", className: "text-amber" };
  }
  if (id === "backup" && phase === "restoring") {
    return { label: "restaurando", className: "text-amber" };
  }
  if (phase === "recovered") return { label: "validado", className: "text-success" };
  return { label: "online", className: "text-success" };
}

interface LiveNetworkProps {
  phase: SimulationPhase;
  running: boolean;
  firewallEnabled: boolean;
}

export function LiveNetwork({ phase, running, firewallEnabled }: LiveNetworkProps) {
  const [selected, setSelected] = useState<NodeId>("firewall");
  const node = topologyNodes.find((item) => item.id === selected)!;
  const attackVisible = phase === "attack" || phase === "detected";

  return (
    <section className="glass overflow-hidden rounded-xl" aria-labelledby="network-live-title">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] text-cyan uppercase">
            Tráfego em tempo real
          </p>
          <h2 id="network-live-title" className="mt-1 text-lg font-semibold text-foreground">
            Topologia operacional
          </h2>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-surface-2 px-3 py-1 font-mono text-[10px] text-muted-foreground uppercase">
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              running ? "animate-pulse bg-success" : "bg-amber",
            )}
          />
          {running ? "telemetria ativa" : "telemetria pausada"}
        </span>
      </div>

      <div className="relative overflow-x-auto">
        <div className="grid-bg relative h-[480px] min-w-[680px] opacity-95">
          <svg
            className="absolute inset-0 h-full w-full"
            viewBox="0 0 1000 480"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {links.map((link, index) => {
              const from = positions[link.from];
              const to = positions[link.to];
              const attackLink =
                (link.from === "server" && link.to === "kali") ||
                (link.from === "server" && link.to === "iot");
              const lineColor = attackVisible && attackLink ? "stroke-danger" : "stroke-cyan/55";
              return (
                <g key={`${link.from}-${link.to}`}>
                  <line
                    x1={from.x}
                    y1={from.y}
                    x2={to.x}
                    y2={to.y}
                    vectorEffect="non-scaling-stroke"
                    className={cn("dash-flow", firewallEnabled ? lineColor : "stroke-danger/60")}
                    strokeWidth={attackVisible && attackLink ? 2.5 : 1.5}
                  />
                  {running && firewallEnabled && (
                    <circle
                      r="4"
                      className={attackVisible && attackLink ? "fill-danger" : "fill-cyan"}
                    >
                      <animateMotion
                        dur={`${2.2 + index * 0.18}s`}
                        repeatCount="indefinite"
                        path={`M ${from.x} ${from.y} L ${to.x} ${to.y}`}
                      />
                    </circle>
                  )}
                </g>
              );
            })}
            {attackVisible && (
              <line
                x1={positions.iot.x}
                y1={positions.iot.y}
                x2={positions.backup.x}
                y2={positions.backup.y}
                vectorEffect="non-scaling-stroke"
                className="dash-flow stroke-danger"
                strokeWidth="2.5"
              />
            )}
          </svg>

          {topologyNodes.map((item) => {
            const Icon = icons[item.id];
            const position = positions[item.id];
            const status = getNodeStatus(item.id, phase);
            const active = selected === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelected(item.id)}
                aria-pressed={active}
                className={cn(
                  "absolute flex w-28 -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 rounded-lg border bg-surface/95 px-2 py-3 text-center shadow-lg transition-transform hover:scale-105 sm:w-32",
                  zoneStyles[item.zone],
                  active && "glow-cyan scale-105",
                )}
                style={{ left: `${position.x / 10}%`, top: `${position.y / 4.8}%` }}
              >
                <Icon className="h-5 w-5" strokeWidth={1.8} />
                <span className="text-[11px] leading-tight font-semibold text-foreground">
                  {item.label}
                </span>
                <span className="font-mono text-[8px] tracking-wide text-muted-foreground uppercase">
                  {item.sub}
                </span>
                <span className={cn("font-mono text-[9px] uppercase", status.className)}>
                  ● {status.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid gap-4 border-t border-border bg-surface/60 p-5 sm:grid-cols-[1fr_1.2fr]">
        <div>
          <span
            className={cn(
              "inline-flex rounded border px-2 py-0.5 font-mono text-[9px] tracking-widest uppercase",
              zoneStyles[node.zone],
            )}
          >
            zona {node.zone}
          </span>
          <h3 className="mt-2 font-semibold text-foreground">{node.label}</h3>
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{node.detail}</p>
        </div>
        <ul className="grid content-start gap-2 sm:grid-cols-2">
          {node.specs.map((spec) => (
            <li key={spec} className="flex gap-2 font-mono text-[10px] text-foreground/80">
              <span className="text-cyan">›</span>
              {spec}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
