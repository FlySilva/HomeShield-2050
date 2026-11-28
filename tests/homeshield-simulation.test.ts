import { describe, expect, test } from "bun:test";
import {
  createInitialSimulationState,
  getSecurityScore,
  simulationReducer,
  type SimulationState,
} from "../src/lib/homeshield-simulation";

function ticks(state: SimulationState, amount: number): SimulationState {
  let next = state;
  for (let index = 0; index < amount; index += 1) {
    next = simulationReducer(next, { type: "TICK" });
  }
  return next;
}

describe("simulação operacional HomeShield", () => {
  test("inicia com todas as defesas ativas e pontuação 100", () => {
    const state = createInitialSimulationState();
    expect(getSecurityScore(state)).toBe(100);
    expect(Object.values(state.modules).every(Boolean)).toBe(true);
  });

  test("detecta o ataque após quatro segundos simulados", () => {
    const started = simulationReducer(createInitialSimulationState(), { type: "START_ATTACK" });
    const detected = ticks(started, 4);
    expect(detected.phase).toBe("detected");
    expect(detected.events.some((event) => event.source === "suricata")).toBe(true);
  });

  test("contém automaticamente quatro segundos após a detecção", () => {
    const started = simulationReducer(createInitialSimulationState(), { type: "START_ATTACK" });
    const contained = ticks(started, 8);
    expect(contained.phase).toBe("contained");
    expect(contained.events.some((event) => event.message.includes("quarentena"))).toBe(true);
  });

  test("não contém o incidente quando o IPS está desativado", () => {
    const initial = createInitialSimulationState();
    const withoutIps = simulationReducer(initial, { type: "TOGGLE_MODULE", module: "ips" });
    const started = simulationReducer(withoutIps, { type: "START_ATTACK" });
    const detected = ticks(started, 8);
    expect(detected.phase).toBe("detected");
    expect(detected.events.at(-1)?.message).toContain("Contenção indisponível");
  });

  test("não restaura sem o backup imutável", () => {
    const started = simulationReducer(createInitialSimulationState(), { type: "START_ATTACK" });
    const contained = ticks(started, 8);
    const withoutBackup = simulationReducer(contained, {
      type: "TOGGLE_MODULE",
      module: "backup",
    });
    const result = simulationReducer(withoutBackup, { type: "RESTORE" });
    expect(result.phase).toBe("contained");
    expect(result.events.at(-1)?.message).toContain("Restauração bloqueada");
  });

  test("restaura os 412 arquivos e encerra sem perda de dados", () => {
    const started = simulationReducer(createInitialSimulationState(), { type: "START_ATTACK" });
    const contained = ticks(started, 8);
    const restoring = simulationReducer(contained, { type: "RESTORE" });
    const recovered = ticks(restoring, 5);
    expect(recovered.phase).toBe("recovered");
    expect(recovered.events.some((event) => event.message.includes("412/412"))).toBe(true);
    expect(recovered.events.some((event) => event.message.includes("0 byte"))).toBe(true);
  });

  test("conclui o diagnóstico dos seis serviços em três segundos", () => {
    const running = simulationReducer(createInitialSimulationState(), { type: "RUN_DIAGNOSTIC" });
    const completed = ticks(running, 3);
    expect(completed.diagnosticRunning).toBe(false);
    expect(completed.diagnosticRuns).toBe(1);
    expect(completed.events.at(-1)?.message).toContain("6/6 serviços operacionais");
  });
});
