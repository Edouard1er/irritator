import { experimentApi, experimentMediaType } from '../../../../../../../packages/contracts/guiers-experiments';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (process.env.GUIERS_10F_ARCHIVES_ONLY === '1')
    return Response.json({ error: { code: 'ENGINE_UNAVAILABLE', message: 'Catalogue local indisponible.' } }, { status: 503 });
  if (!request.body || request.headers.get('content-type') !== experimentMediaType)
    return Response.json({ error: { code: 'GUIERS_ARCHIVE', message: 'Paquet Guiers natif attendu.' } }, { status: 415 });

  // A rewrite would clone the upload and truncate it at Next's proxy buffer.
  const api = process.env.IRRITATOR_API_URL ?? 'http://127.0.0.1:3001';
  const options: RequestInit & { duplex: 'half' } = {
    method: 'POST', headers: { 'content-type': experimentMediaType }, body: request.body, duplex: 'half',
    signal: request.signal, cache: 'no-store',
  };
  try {
    const response = await fetch(api + experimentApi + '/import', options);
    return new Response(response.body, { status: response.status, headers: { 'content-type': 'application/json; charset=utf-8' } });
  } catch {
    return Response.json({ error: { code: 'ENGINE_UNAVAILABLE', message: 'Le service local d’import est indisponible.' } }, { status: 502 });
  }
}
