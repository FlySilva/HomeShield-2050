import { useEffect, useReducer, useRef, useState } from "react";
import {
  Activity,
  Check,
  CheckCircle2,
  CircleGauge,
  DatabaseBackup,
  Download,
  FileCheck2,
  GlobeLock,
  HeartPulse,
  LoaderCircle,
  Network,
  Pause,
  Play,
  RotateCcw,
  Server,
  ShieldCheck,
  ShieldEllipsis,
  Siren,
  TerminalSquare,
  Wifi,
} from "lucide-react";
import { IncidentPanel } from "./IncidentPanel";
import { LiveNetwork } from "./LiveNetwork";
import {
  createInitialSimulationState,
  formatSimulationTime,
  getSecurityScore,
  moduleDefinitions,
  simulationReducer,
  type EventLevel,
  type ModuleId,
  type SimulationState,
} from "@/lib/homeshield-simulation";
import { cn } from "@/lib/utils";

const moduleIcons: Record<ModuleId, typeof ShieldCheck> = {
  firewall: ShieldEllipsis,
  ips: Activity,
  dns: GlobeLock,
  vpn: Wifi,
  backup: DatabaseBackup,
};

const eventLevelStyles: Record<EventLevel, string> = {
  info: "text-cyan",
  success: "text-success",
  warning: "text-amber",
  critical: "text-danger",
};

const phaseBanner: Record<SimulationState["phase"], { title: string; detail: string }> = {
  normal: {
    title: "Todos os sistemas operacionais",
    detail: "Segmentação, identidade, monitoramento e recuperação validados.",
  },
  attack: {
    title: "Ataque controlado em andamento",
    detail: "O Kali está testando o perímetro e tentando movimentação lateral.",
  },
  detected: {
    title: "Ameaça identificada pelo Wazuh e Suricata",
    detail: "A automação de resposta está preparando a quarentena dos hosts.",
  },
  contained: {
    title: "Ameaça contida sem propagação",
    detail: "Os hosts suspeitos estão isolados; o backup permanece íntegro.",
  },
  restoring: {
    title: "Recuperação em andamento",
    detail: "O snapshot imutável está sendo restaurado e verificado por hash.",
  },
  recovered: {
    title: "Operação recuperada com sucesso",
    detail: "412 arquivos validados, 0 byte perdido e evidências registradas.",
  },
};

function MetricCard({
  icon: Icon,
  label,
  value,
  detail,
  tone = "cyan",
}: {
  icon: typeof Activity;
  label: string;
  value: string;
  detail: string;
  tone?: "cyan" | "success" | "violet" | "amber";
}) {
  const tones = {
    cyan: "border-cyan/35 bg-cyan/10 text-cyan",
    success: "border-success/35 bg-success/10 text-success",
    violet: "border-violet/35 bg-violet/10 text-violet",
    amber: "border-amber/35 bg-amber/10 text-amber",
  };

  return (
    <article className="glass rounded-xl p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
            {label}
          </p>
          <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {value}
          </p>
        </div>
        <span className={cn("rounded-lg border p-2", tones[tone])}>
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{detail}</p>
    </article>
  );
}

function EventConsole({ state }: { state: SimulationState }) {
  const consoleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = consoleRef.current;
    if (element) element.scrollTop = element.scrollHeight;
  }, [state.events]);

  return (
    <section
      className="glass flex min-h-0 flex-col overflow-hidden rounded-xl"
      aria-labelledby="events-title"
    >
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-4">
        <div className="flex items-center gap-2">
          <TerminalSquare className="h-4 w-4 text-violet" />
          <div>
            <h2 id="events-title" className="text-sm font-semibold text-foreground">
              Console de eventos
            </h2>
            <p className="font-mono text-[9px] text-muted-foreground">wazuh://homeshield/live</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 font-mono text-[9px] text-success uppercase">
          <span
            className={cn("h-1.5 w-1.5 rounded-full bg-success", state.running && "animate-pulse")}
          />
          live
        </span>
      </div>
      <div
        ref={consoleRef}
        className="h-[430px] space-y-3 overflow-y-auto bg-background/70 p-4 font-mono text-[10px] leading-relaxed"
        aria-live="polite"
        aria-label="Eventos da simulação"
      >
        {state.events.map((event) => (
          <div
            key={event.id}
            className="grid grid-cols-[38px_1fr] gap-2 border-b border-border/45 pb-3 last:border-0"
          >
            <span className="text-muted-foreground">{event.time}</span>
            <div>
              <span className="text-violet">[{event.source}]</span>{" "}
              <span className={eventLevelStyles[event.level]}>{event.message}</span>
            </div>
          </div>
        ))}
        <p className="text-cyan" aria-hidden="true">
          <span className="animate-pulse">▍</span>
        </p>
      </div>
      <div className="flex items-center justify-between border-t border-border px-4 py-3 font-mono text-[9px] text-muted-foreground uppercase">
        <span>{state.events.length} eventos na sessão</span>
        <span>retenção local</span>
      </div>
    </section>
  );
}

function DefenseModules({
  state,
  onToggle,
}: {
  state: SimulationState;
  onToggle: (module: ModuleId) => void;
}) {
  const score = getSecurityScore(state);

  return (
    <section className="glass rounded-xl p-5 sm:p-6" aria-labelledby="defenses-title">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] text-violet uppercase">
            Defesa em profundidade
          </p>
          <h2 id="defenses-title" className="mt-1 text-lg font-semibold text-foreground">
            Módulos de proteção
          </h2>
        </div>
        <div className="text-right">
          <p className="text-2xl font-semibold text-foreground">{score}</p>
          <p className="font-mono text-[9px] text-muted-foreground uppercase">score / 100</p>
        </div>
      </div>
      <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
        Ative ou desative camadas para observar o impacto na postura e na resposta ao incidente.
      </p>
      <div className="mt-5 space-y-2.5">
        {moduleDefinitions.map((module) => {
          const Icon = moduleIcons[module.id];
          const enabled = state.modules[module.id];
          return (
            <div
              key={module.id}
              className={cn(
                "flex items-center gap-3 rounded-lg border p-3 transition-colors",
                enabled ? "border-border bg-surface/70" : "border-danger/40 bg-danger/5",
              )}
            >
              <span
                className={cn(
                  "shrink-0 rounded-md border p-2",
                  enabled
                    ? "border-success/30 bg-success/10 text-success"
                    : "border-danger/35 bg-danger/10 text-danger",
                )}
              >
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <h3 className="text-sm font-semibold text-foreground">{module.label}</h3>
                  <span className="font-mono text-[8px] text-muted-foreground uppercase">
                    {module.short}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                  {module.description}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={enabled}
                aria-label={`${enabled ? "Desativar" : "Ativar"} ${module.label}`}
                onClick={() => onToggle(module.id)}
                className={cn(
                  "relative h-6 w-11 shrink-0 rounded-full border transition-colors",
                  enabled ? "border-success/60 bg-success/25" : "border-border bg-surface-2",
                )}
              >
                <span
                  className={cn(
                    "absolute top-[3px] h-4 w-4 rounded-full transition-all",
                    enabled ? "left-[23px] bg-success" : "left-[3px] bg-muted-foreground",
                  )}
                />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function Diagnostics({ state, onRun }: { state: SimulationState; onRun: () => void }) {
  const services = [
    {
      name: "pfSense + Suricata",
      detail: "WAN · 4 VLANs · IPS em modo bloqueio",
      enabled: state.modules.firewall && state.modules.ips,
      icon: ShieldEllipsis,
    },
    {
      name: "Windows Server 2022",
      detail: "AD DS · GPO · Hyper-V · 17 hosts",
      enabled: true,
      icon: Server,
    },
    {
      name: "DNS interno + DoT",
      detail: "Cloudflare / Quad9 · DNSBL ativo",
      enabled: state.modules.dns,
      icon: GlobeLock,
    },
    {
      name: "WireGuard",
      detail: "UDP/51820 · 2 peers · MFA no domínio",
      enabled: state.modules.vpn,
      icon: Wifi,
    },
    {
      name: "NAS + Restic",
      detail: "Snapshot a91f3c · retenção de 30 dias",
      enabled: state.modules.backup,
      icon: DatabaseBackup,
    },
    {
      name: "Wazuh SIEM",
      detail: "Correlação · inventário · resposta ativa",
      enabled: true,
      icon: Activity,
    },
  ];
  const operational = services.filter((service) => service.enabled).length;
  const progress = state.diagnosticRunning
    ? Math.min(100, (state.diagnosticElapsed / 3) * 100)
    : state.diagnosticRuns > 0
      ? 100
      : 0;

  return (
    <section className="glass rounded-xl p-5 sm:p-6" aria-labelledby="diagnostics-title">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] text-success uppercase">
            Verificação de prontidão
          </p>
          <h2 id="diagnostics-title" className="mt-1 text-lg font-semibold text-foreground">
            Diagnóstico dos serviços
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Valide todos os componentes antes de apresentar o projeto à banca.
          </p>
        </div>
        <button
          type="button"
          onClick={onRun}
          disabled={state.diagnosticRunning}
          className="inline-flex items-center gap-2 rounded-md border border-cyan/50 bg-cyan/10 px-4 py-2 text-sm font-semibold text-cyan transition-colors hover:bg-cyan/15 disabled:opacity-60"
        >
          {state.diagnosticRunning ? (
            <LoaderCircle className="h-4 w-4 animate-spin" />
          ) : (
            <HeartPulse className="h-4 w-4" />
          )}
          {state.diagnosticRunning ? "Verificando..." : "Executar diagnóstico"}
        </button>
      </div>

      <div className="mt-5 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface-2">
          <div
            className="h-full rounded-full bg-success transition-all duration-1000"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="font-mono text-[10px] text-muted-foreground">
          {state.diagnosticRuns > 0 && !state.diagnosticRunning
            ? `${operational}/6 operacionais`
            : state.diagnosticRunning
              ? `${Math.round(progress)}%`
              : "aguardando"}
        </span>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {services.map((service) => {
          const Icon = service.icon;
          return (
            <article
              key={service.name}
              className="rounded-lg border border-border bg-surface/60 p-4"
            >
              <div className="flex items-center justify-between gap-3">
                <Icon className={cn("h-4 w-4", service.enabled ? "text-cyan" : "text-danger")} />
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 font-mono text-[9px] uppercase",
                    service.enabled ? "text-success" : "text-danger",
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      service.enabled ? "bg-success" : "bg-danger",
                    )}
                  />
                  {service.enabled ? "operacional" : "indisponível"}
                </span>
              </div>
              <h3 className="mt-3 text-sm font-semibold text-foreground">{service.name}</h3>
              <p className="mt-1 font-mono text-[9px] leading-relaxed text-muted-foreground">
                {service.detail}
              </p>
            </article>
          );
        })}
      </div>
    </section>
  );
}

export function OperationsDashboard() {
  const [state, dispatch] = useReducer(simulationReducer, createInitialSimulationState());
  const [reportExported, setReportExported] = useState(false);
  const score = getSecurityScore(state);
  const banner = phaseBanner[state.phase];
  const normalTraffic = 860 + ((state.elapsed * 37) % 240);
  const traffic = state.phase === "attack" || state.phase === "detected" ? 12400 : normalTraffic;
  const activeHosts = state.phase === "contained" || state.phase === "restoring" ? 15 : 17;
  const incidentActive = ["attack", "detected", "contained", "restoring"].includes(state.phase);

  useEffect(() => {
    const timer = window.setInterval(() => dispatch({ type: "TICK" }), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const exportReport = () => {
    const lines = [
      "HOMESHIELD 2050 — RELATÓRIO DA SIMULAÇÃO OPERACIONAL",
      "==================================================",
      "Documento gerado localmente pelo simulador educacional.",
      "",
      `Estado final: ${state.phase}`,
      `Tempo simulado: ${formatSimulationTime(state.elapsed)}`,
      `Score de segurança: ${score}/100`,
      `Incidentes executados: ${state.incidents}`,
      `Diagnósticos executados: ${state.diagnosticRuns}`,
      "",
      "MÓDULOS",
      ...moduleDefinitions.map(
        (module) => `- ${module.label}: ${state.modules[module.id] ? "ATIVO" : "DESATIVADO"}`,
      ),
      "",
      "RESULTADOS DE REFERÊNCIA",
      "- Detecção média: 16 s",
      "- Tempo de contenção: 1 m 43 s",
      "- RTO comprovado: 18 min",
      "- Arquivos restaurados: 412/412",
      "- Perda de dados: 0 byte",
      "- Vulnerabilidades críticas residuais: 0",
      "",
      "LINHA DO TEMPO",
      ...state.events.map(
        (event) => `[${event.time}] [${event.source}] [${event.level}] ${event.message}`,
      ),
      "",
      "Nota: esta simulação não acessa dispositivos reais nem executa comandos de rede.",
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "homeshield2050-relatorio-simulacao.txt";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setReportExported(true);
    window.setTimeout(() => setReportExported(false), 2000);
  };

  return (
    <main className="mx-auto max-w-[1600px] px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <section className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-3xl">
          <span className="inline-flex items-center gap-2 rounded-full border border-cyan/40 bg-cyan/10 px-3 py-1 font-mono text-[10px] tracking-[0.2em] text-cyan uppercase">
            <CircleGauge className="h-3.5 w-3.5" /> simulation console · v1.0
          </span>
          <h1 className="mt-5 text-3xl leading-tight font-semibold tracking-tight text-balance text-foreground sm:text-5xl">
            Sua smart home, <span className="text-gradient">sob controle.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
            Explore o HomeShield 2050 em funcionamento: tráfego entre VLANs, detecção de ameaças,
            resposta automatizada e recuperação validada — tudo em um ambiente seguro de
            demonstração.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="mr-2 rounded-lg border border-border bg-surface px-3 py-2">
            <p className="font-mono text-[9px] text-muted-foreground uppercase">tempo de sessão</p>
            <p className="mt-0.5 font-mono text-lg text-foreground">
              {formatSimulationTime(state.elapsed)}
            </p>
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: "TOGGLE_RUNNING" })}
            className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-4 py-2.5 text-sm text-foreground transition-colors hover:bg-surface-2"
          >
            {state.running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            {state.running ? "Pausar" : "Retomar"}
          </button>
          <button
            type="button"
            onClick={() => dispatch({ type: "RESET" })}
            className="inline-flex items-center gap-2 rounded-md border border-border bg-surface px-4 py-2.5 text-sm text-foreground transition-colors hover:bg-surface-2"
          >
            <RotateCcw className="h-4 w-4" /> Reiniciar
          </button>
        </div>
      </section>

      <div
        className={cn(
          "mt-7 flex items-start gap-3 rounded-xl border px-4 py-3.5 sm:items-center",
          incidentActive && state.phase !== "restoring"
            ? "border-danger/45 bg-danger/10"
            : state.phase === "restoring"
              ? "border-amber/45 bg-amber/10"
              : "border-success/45 bg-success/10",
        )}
        role="status"
      >
        {incidentActive ? (
          <Siren
            className={cn(
              "mt-0.5 h-5 w-5 shrink-0 sm:mt-0",
              state.phase === "restoring" ? "text-amber" : "text-danger",
            )}
          />
        ) : (
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success sm:mt-0" />
        )}
        <div>
          <p className="text-sm font-semibold text-foreground">{banner.title}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">{banner.detail}</p>
        </div>
      </div>

      <section
        className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Indicadores da simulação"
      >
        <MetricCard
          icon={ShieldCheck}
          label="Postura de segurança"
          value={`${score}/100`}
          detail={
            score === 100
              ? "Todas as camadas essenciais ativas"
              : "Revise os módulos desativados ou o incidente"
          }
          tone={score >= 90 ? "success" : "amber"}
        />
        <MetricCard
          icon={Network}
          label="Hosts monitorados"
          value={activeHosts === 15 ? "15 + 2" : "17"}
          detail={
            activeHosts === 15
              ? "15 ativos · 2 em quarentena"
              : "17 ativos · inventário sincronizado"
          }
        />
        <MetricCard
          icon={Activity}
          label="Tráfego inspecionado"
          value={`${new Intl.NumberFormat("pt-BR").format(traffic)} pps`}
          detail={
            traffic > 10000 ? "Volume anômalo sob análise do IPS" : "Volume dentro da linha de base"
          }
          tone={traffic > 10000 ? "amber" : "violet"}
        />
        <MetricCard
          icon={DatabaseBackup}
          label="Último backup"
          value="Íntegro"
          detail="Snapshot a91f3c · 412 arquivos · 03:07"
          tone="success"
        />
      </section>

      <div className="mt-5 grid items-start gap-5 2xl:grid-cols-[minmax(0,1.55fr)_minmax(340px,0.65fr)]">
        <LiveNetwork
          phase={state.phase}
          running={state.running}
          firewallEnabled={state.modules.firewall}
        />
        <EventConsole state={state} />
      </div>

      <div className="mt-5 grid items-start gap-5 xl:grid-cols-2">
        <IncidentPanel state={state} onAction={dispatch} />
        <DefenseModules
          state={state}
          onToggle={(module) => dispatch({ type: "TOGGLE_MODULE", module })}
        />
      </div>

      <div className="mt-5">
        <Diagnostics state={state} onRun={() => dispatch({ type: "RUN_DIAGNOSTIC" })} />
      </div>

      <section className="glass mt-5 flex flex-col gap-5 rounded-xl p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-4">
          <span className="rounded-lg border border-violet/40 bg-violet/10 p-3 text-violet">
            <FileCheck2 className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-semibold text-foreground">Relatório da sessão</h2>
            <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              Exporte os indicadores, módulos e eventos da simulação para anexar às evidências do
              projeto.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={exportReport}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          {reportExported ? <Check className="h-4 w-4" /> : <Download className="h-4 w-4" />}
          {reportExported ? "Relatório exportado" : "Exportar relatório"}
        </button>
      </section>

      <footer className="flex flex-col gap-2 py-8 text-center sm:flex-row sm:items-center sm:justify-between sm:text-left">
        <p className="font-mono text-[10px] tracking-widest text-muted-foreground uppercase">
          HomeShield 2050 · simulador educacional
        </p>
        <p className="text-xs text-muted-foreground">
          Nenhum dispositivo real é acessado; todo o tráfego e os eventos são simulados localmente.
        </p>
      </footer>
    </main>
  );
}
