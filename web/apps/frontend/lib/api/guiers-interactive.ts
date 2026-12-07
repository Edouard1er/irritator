import { requestApiJson } from './client';
import { interactiveApi } from '../../../../packages/contracts/guiers-interactive';

export const interactiveUrl = '/guiers-natif?interactive=1';

export async function interactiveRequest<T>(path = '', data?: unknown) {
  return await requestApiJson(`${interactiveApi}${path}`, {
    method: data === undefined ? 'GET' : 'POST',
    headers: { 'x-guiers-workshop': 'interactive-v1', ...(data === undefined ? {} : { 'content-type': 'application/json' }) },
    ...(data === undefined ? {} : { body: JSON.stringify(data) }),
    signal: AbortSignal.timeout(210_000),
  }) as T;
}
