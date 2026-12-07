import { experimentApi, type ExperimentEntry, type ExperimentMetadata, type WorkshopSession } from '../../../../packages/contracts/guiers-experiments';
import { requestApiJson } from './client';

export const workshopSessionKey = 'guiers-active-workshop';
export const libraryUrl = '/guiers-natif/experiences';
export type RunDetail = ExperimentEntry & { metadata: ExperimentMetadata; phase?: string };

export function experiments<T>(path = '', input?: unknown, method = input === undefined ? 'GET' : 'POST', signal?: AbortSignal) {
  return requestApiJson(`${experimentApi}${path}`, {
    method, signal, ...(input === undefined ? {} : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(input) }),
  }) as Promise<T>;
}

export async function selectedWorkshop() {
  const id = localStorage.getItem(workshopSessionKey);
  if (!id) return undefined;
  const { sessions } = await experiments<{ sessions: WorkshopSession[] }>();
  return sessions.find(row => row.id === id);
}

export async function waitForArchivedRun(id: string, signal: AbortSignal): Promise<RunDetail> {
  for (;;) {
    signal.throwIfAborted();
    const row = await experiments<RunDetail>(`/runs/${id}`, undefined, 'GET', signal);
    if (!['prepared', 'running'].includes(row.manifest.status)) return row;
    await new Promise(resolve => setTimeout(resolve, 700));
  }
}
