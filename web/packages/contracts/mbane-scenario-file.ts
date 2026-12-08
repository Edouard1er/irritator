export function serializeMbaneScenario(scenario: unknown): string {
  return JSON.stringify({ format: 'irritator-atelier-mbane', scenario });
}
