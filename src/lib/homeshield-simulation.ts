export type SimulationPhase =
  "normal" | "attack" | "detected" | "contained" | "restoring" | "recovered";

export type ModuleId = "firewall" | "ips" | "dns" | "vpn" | "backup";
export type EventLevel = "info" | "success" | "warning" | "critical";

export interface SimulationEvent {
  id: number;
  time: string;
  source: string;
  level: EventLevel;
  message: string;
}

export interface SimulationState {
  phase: SimulationPhase;
  running: boolean;
  elapsed: number;
  phaseElapsed: number;
  incidents: number;
  eventSeq: number;
  events: SimulationEvent[];
  modules: Record<ModuleId, boolean>;
  diagnosticRunning: boolean;
  diagnosticElapsed: number;
  diagnosticRuns: number;
}

export type SimulationAction =
  | { type: "TICK" }
  | { type: "TOGGLE_RUNNING" }
  | { type: "START_ATTACK" }
  | { type: "CONTAIN" }
  | { type: "RESTORE" }
  | { type: "RESET" }
  | { type: "TOGGLE_MODULE"; module: ModuleId }
  | { type: "RUN_DIAGNOSTIC" };

export const moduleDefinitions: Array<{
  id: ModuleId;
  label: string;
  short: string;
  description: string;
  weight: number;
}> = [
  {
    id: "firewall",
    label: "Firewall pfSense",
    short: "Perímetro",
    description: "Negação padrão e isolamento entre as quatro VLANs.",
    weight: 25,
  },
  {
    id: "ips",
    label: "Suricata IPS",
    short: "Detecção",
    description: "Identifica o scan e alimenta a quarentena dinâmica.",
    weight: 20,
  },
  {
    id: "dns",
    label: "DNS seguro",
    short: "Filtragem",
    description: "DoT, DNSBL e bloqueio de domínios maliciosos.",
    weight: 10,
  },
  {
    id: "vpn",
    label: "WireGuard VPN",
    short: "Acesso remoto",
    description: "Túnel cifrado como único caminho administrativo externo.",
    weight: 10,
  },
  {
    id: "backup",
    label: "Backup imutável",
    short: "Recuperação",
    description: "Snapshots Restic verificados e prontos para restauração.",
    weight: 15,
  },
];

const initialEvents: SimulationEvent[] = [
  {
    id: 1,
    time: "00:00",
    source: "wazuh",
    level: "success",
    message: "SIEM conectado · 17 agentes ativos e inventário sincronizado",
  },
  {
    id: 2,
    time: "00:00",
    source: "pfsense",
    level: "info",
    message: "Política inter-VLAN carregada · negação padrão ativa",
  },
  {
    id: 3,
    time: "00:00",
    source: "dns",
    level: "success",
    message: "Forwarders DoT validados · 180.420 domínios na lista DNSBL",
  },
  {
    id: 4,
    time: "00:00",
    source: "backup",
    level: "success",
    message: "Snapshot a91f3c verificado · 412/412 arquivos íntegros",
  },
  {
    id: 5,
    time: "00:00",
    source: "wireguard",
    level: "info",
    message: "2 peers autenticados · handshake mais recente há 42 s",
  },
];

export function createInitialSimulationState(): SimulationState {
  return {
    phase: "normal",
    running: true,
    elapsed: 0,
    phaseElapsed: 0,
    incidents: 0,
    eventSeq: initialEvents.length,
    events: initialEvents.map((event) => ({ ...event })),
    modules: {
      firewall: true,
      ips: true,
      dns: true,
      vpn: true,
      backup: true,
    },
    diagnosticRunning: false,
    diagnosticElapsed: 0,
    diagnosticRuns: 0,
  };
}

export function formatSimulationTime(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0");
  const remainingSeconds = (seconds % 60).toString().padStart(2, "0");
  return `${minutes}:${remainingSeconds}`;
}

function withLogs(
  state: SimulationState,
  logs: Array<Pick<SimulationEvent, "source" | "level" | "message">>,
): SimulationState {
  const events = logs.map((log, index) => ({
    ...log,
    id: state.eventSeq + index + 1,
    time: formatSimulationTime(state.elapsed),
  }));

  return {
    ...state,
    eventSeq: state.eventSeq + events.length,
    events: [...state.events, ...events].slice(-60),
  };
}

function containIncident(state: SimulationState): SimulationState {
  if (!state.modules.firewall || !state.modules.ips) {
    return withLogs(state, [
      {
        source: "auto_response",
        level: "critical",
        message: "Contenção indisponível · pfSense e Suricata precisam estar ativos",
      },
    ]);
  }

  return withLogs(
    {
      ...state,
      phase: "contained",
      phaseElapsed: 0,
    },
    [
      {
        source: "suricata",
        level: "critical",
        message: "IPS BLOCK · assinatura 2010935 · origem adicionada à quarentena",
      },
      {
        source: "auto_response",
        level: "success",
        message: "Regra dinâmica aplicada · Kali e câmera isolados em 1 m 43 s",
      },
      {
        source: "pfsense",
        level: "success",
        message: "Movimentação lateral bloqueada · VLAN 20 sem acesso às VLANs 10/30",
      },
    ],
  );
}

export function simulationReducer(
  state: SimulationState,
  action: SimulationAction,
): SimulationState {
  switch (action.type) {
    case "TOGGLE_RUNNING":
      return { ...state, running: !state.running };

    case "RESET":
      return createInitialSimulationState();

    case "TOGGLE_MODULE": {
      const enabled = !state.modules[action.module];
      const definition = moduleDefinitions.find((module) => module.id === action.module);
      const next = {
        ...state,
        modules: { ...state.modules, [action.module]: enabled },
      };
      return withLogs(next, [
        {
          source: action.module,
          level: enabled ? "success" : "warning",
          message: `${definition?.label ?? action.module} ${enabled ? "reativado" : "desativado"} pelo operador`,
        },
      ]);
    }

    case "START_ATTACK": {
      if (state.phase !== "normal" && state.phase !== "recovered") return state;
      return withLogs(
        {
          ...state,
          phase: "attack",
          phaseElapsed: 0,
          incidents: state.incidents + 1,
        },
        [
          {
            source: "kali",
            level: "warning",
            message: "Janela autorizada iniciada · nmap -sS -p- 10.10.10.0/24",
          },
          {
            source: "kali",
            level: "critical",
            message: "240 tentativas telnet contra camera-hall · pivot para VLAN 30 detectado",
          },
        ],
      );
    }

    case "CONTAIN":
      if (state.phase !== "attack" && state.phase !== "detected") return state;
      return containIncident(state);

    case "RESTORE": {
      if (state.phase !== "contained") return state;
      if (!state.modules.backup) {
        return withLogs(state, [
          {
            source: "backup",
            level: "critical",
            message: "Restauração bloqueada · reative o módulo de backup imutável",
          },
        ]);
      }
      return withLogs({ ...state, phase: "restoring", phaseElapsed: 0 }, [
        {
          source: "backup",
          level: "info",
          message: "restic restore a91f3c iniciado · validação de hash em andamento",
        },
      ]);
    }

    case "RUN_DIAGNOSTIC":
      if (state.diagnosticRunning) return state;
      return withLogs({ ...state, diagnosticRunning: true, diagnosticElapsed: 0 }, [
        {
          source: "diagnostic",
          level: "info",
          message: "Diagnóstico iniciado · rede, identidade, DNS, VPN e backup",
        },
      ]);

    case "TICK": {
      if (!state.running) return state;

      let next: SimulationState = {
        ...state,
        elapsed: state.elapsed + 1,
        phaseElapsed: state.phaseElapsed + 1,
        diagnosticElapsed: state.diagnosticRunning
          ? state.diagnosticElapsed + 1
          : state.diagnosticElapsed,
      };

      if (next.diagnosticRunning && next.diagnosticElapsed === 3) {
        const activeServices = Object.values(next.modules).filter(Boolean).length + 1;
        next = withLogs(
          {
            ...next,
            diagnosticRunning: false,
            diagnosticRuns: next.diagnosticRuns + 1,
          },
          [
            {
              source: "diagnostic",
              level: activeServices === 6 ? "success" : "warning",
              message: `Diagnóstico concluído · ${activeServices}/6 serviços operacionais · relatório atualizado`,
            },
          ],
        );
      }

      if (next.phase === "attack" && next.phaseElapsed === 4) {
        next = withLogs({ ...next, phase: "detected", phaseElapsed: 0 }, [
          {
            source: "suricata",
            level: "critical",
            message: "ET SCAN Potential SYN Flood/Portscan · severidade alta · src 10.10.99.10",
          },
          {
            source: "wazuh",
            level: "warning",
            message: "Correlação concluída em 16 s · scan + brute force + tentativa de pivot",
          },
        ]);
      }

      if (next.phase === "detected" && next.phaseElapsed === 4) {
        next = containIncident(next);
      }

      if (next.phase === "restoring" && next.phaseElapsed === 5) {
        if (!next.modules.backup) {
          next = withLogs({ ...next, phase: "contained", phaseElapsed: 0 }, [
            {
              source: "backup",
              level: "critical",
              message: "Restauração interrompida · repositório indisponível",
            },
          ]);
        } else {
          next = withLogs({ ...next, phase: "recovered", phaseElapsed: 0 }, [
            {
              source: "backup",
              level: "success",
              message: "Restauração concluída · 412/412 arquivos íntegros · perda de 0 byte",
            },
            {
              source: "winsrv",
              level: "success",
              message: "GPO atualizada · telnet desabilitado e credenciais rotacionadas",
            },
            {
              source: "auto_response",
              level: "success",
              message: "Incidente encerrado · RTO 18 min · evidências anexadas ao relatório",
            },
          ]);
        }
      }

      return next;
    }
  }
}

export function getSecurityScore(state: SimulationState): number {
  let score = 100;
  for (const definition of moduleDefinitions) {
    if (!state.modules[definition.id]) score -= definition.weight;
  }

  const phasePenalty: Record<SimulationPhase, number> = {
    normal: 0,
    attack: 18,
    detected: 24,
    contained: 8,
    restoring: 3,
    recovered: 0,
  };

  return Math.max(0, score - phasePenalty[state.phase]);
}

export function getIncidentStep(phase: SimulationPhase): number {
  switch (phase) {
    case "normal":
      return 0;
    case "attack":
    case "detected":
      return 1;
    case "contained":
    case "restoring":
      return 2;
    case "recovered":
      return 3;
  }
}
