import {
  CheckCircle2,
  Crosshair,
  DatabaseBackup,
  LoaderCircle,
  Play,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import {
  getIncidentStep,
  type SimulationAction,
  type SimulationPhase,
  type SimulationState,
} from "@/lib/homeshield-simulation";
import { cn } from "@/lib/utils";

const phaseContent: Record<
  SimulationPhase,
  { eyebrow: string; title: string; description: string }
> = {
  normal: {
    eyebrow: "Pronto para validar",
    title: "Ambiente em normalidade",
    description:
      "Inicie uma janela ofensiva autorizada. O Kali executará reconhecimento e tentará alcançar o backup pela VLAN IoT.",
  },
  attack: {
    eyebrow: "Ataque em andamento",
    title: "O IPS está correlacionando o tráfego",
    description:
      "O Suricata identificará o padrão automaticamente. Você também pode antecipar a contenção manualmente.",
  },
  detected: {
    eyebrow: "Ameaça detectada",
    title: "Resposta automática preparada",
    description:
      "Scan, brute force e tentativa de pivot foram correlacionados pelo Wazuh. A quarentena será aplicada em instantes.",
  },
  contained: {
    eyebrow: "Incidente contido",
    title: "Movimentação lateral bloqueada",
    description:
      "Kali e câmera estão isolados. Restaure a configuração íntegra da câmera a partir do snapshot verificado.",
  },
  restoring: {
    eyebrow: "Recuperação em curso",
    title: "Validando o snapshot a91f3c",
    description:
      "O Restic restaura os arquivos e confere cada hash antes de liberar o dispositivo para operação.",
  },
  recovered: {
    eyebrow: "Ciclo concluído",
    title: "Serviço recuperado sem perda de dados",
    description:
      "O incidente foi encerrado, as credenciais rotacionadas e o telnet desabilitado por GPO. O relatório está pronto.",
  },
};

const steps = [
  { label: "Normalidade", icon: ShieldCheck },
  { label: "Ataque Kali", icon: Crosshair },
  { label: "Contenção", icon: ShieldAlert },
  { label: "Recuperação", icon: DatabaseBackup },
];

interface IncidentPanelProps {
  state: SimulationState;
  onAction: (action: SimulationAction) => void;
}

export function IncidentPanel({ state, onAction }: IncidentPanelProps) {
  const content = phaseContent[state.phase];
  const currentStep = getIncidentStep(state.phase);
  const automaticProgress = Math.min(100, (state.phaseElapsed / 4) * 100);
  const restoreProgress = Math.min(100, (state.phaseElapsed / 5) * 100);

  return (
    <section className="glass rounded-xl p-5 sm:p-6" aria-labelledby="incident-panel-title">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] tracking-[0.2em] text-danger uppercase">
            Playbook de resposta
          </p>
          <h2 id="incident-panel-title" className="mt-1 text-lg font-semibold text-foreground">
            Incidente de ponta a ponta
          </h2>
        </div>
        <span className="rounded border border-border bg-surface-2 px-2.5 py-1 font-mono text-[10px] text-muted-foreground">
          #{state.incidents.toString().padStart(2, "0")}
        </span>
      </div>

      <ol className="mt-6 grid grid-cols-4 gap-1">
        {steps.map((step, index) => {
          const Icon = step.icon;
          const active = index === currentStep;
          const done = index < currentStep;
          return (
            <li key={step.label} className="relative flex flex-col items-center gap-2 text-center">
              {index < steps.length - 1 && (
                <span
                  className={cn(
                    "absolute top-4 left-[calc(50%+1.2rem)] h-px w-[calc(100%-2.4rem)]",
                    done ? "bg-success" : "bg-border",
                  )}
                  aria-hidden="true"
                />
              )}
              <span
                className={cn(
                  "relative z-10 flex h-8 w-8 items-center justify-center rounded-full border bg-surface",
                  active && "glow-cyan border-cyan text-cyan",
                  done && "border-success text-success",
                  !active && !done && "text-muted-foreground",
                )}
                aria-current={active ? "step" : undefined}
              >
                {done ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
              </span>
              <span
                className={cn(
                  "text-[9px] leading-tight sm:text-[10px]",
                  active ? "font-semibold text-foreground" : "text-muted-foreground",
                )}
              >
                {step.label}
              </span>
            </li>
          );
        })}
      </ol>

      <div className="mt-6 rounded-lg border border-border bg-surface/70 p-4">
        <p className="font-mono text-[10px] tracking-widest text-cyan uppercase">
          {content.eyebrow}
        </p>
        <h3 className="mt-2 font-semibold text-foreground">{content.title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{content.description}</p>

        {(state.phase === "attack" || state.phase === "detected") && (
          <div className="mt-4">
            <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
              <span>{state.phase === "attack" ? "detectando" : "contenção automática"}</span>
              <span>{Math.round(automaticProgress)}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-danger transition-all duration-1000"
                style={{ width: `${automaticProgress}%` }}
              />
            </div>
          </div>
        )}

        {state.phase === "restoring" && (
          <div className="mt-4">
            <div className="flex justify-between font-mono text-[10px] text-muted-foreground">
              <span>verificação de integridade</span>
              <span>{Math.round(restoreProgress)}%</span>
            </div>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
              <div
                className="h-full rounded-full bg-success transition-all duration-1000"
                style={{ width: `${restoreProgress}%` }}
              />
            </div>
          </div>
        )}

        <div className="mt-5">
          {(state.phase === "normal" || state.phase === "recovered") && (
            <button
              type="button"
              onClick={() => onAction({ type: "START_ATTACK" })}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              <Play className="h-4 w-4" />
              {state.phase === "normal" ? "Iniciar ataque controlado" : "Executar nova simulação"}
            </button>
          )}

          {(state.phase === "attack" || state.phase === "detected") && (
            <button
              type="button"
              onClick={() => onAction({ type: "CONTAIN" })}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-danger/60 bg-danger/10 px-4 py-2.5 text-sm font-semibold text-danger transition-colors hover:bg-danger/15"
            >
              <ShieldAlert className="h-4 w-4" /> Conter ameaça agora
            </button>
          )}

          {state.phase === "contained" && (
            <button
              type="button"
              onClick={() => onAction({ type: "RESTORE" })}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90"
            >
              <DatabaseBackup className="h-4 w-4" /> Restaurar snapshot íntegro
            </button>
          )}

          {state.phase === "restoring" && (
            <div className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-success/40 bg-success/10 px-4 py-2.5 text-sm font-medium text-success">
              <LoaderCircle className="h-4 w-4 animate-spin" /> Restaurando e verificando...
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
