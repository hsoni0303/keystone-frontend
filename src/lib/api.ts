/* The keystone server over HTTP. Every refusal of it is `{detail: {code, reason, fix}}`. */
import { config } from './config';

export class Refused extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    reason: string,
    readonly fix?: string | null,
  ) {
    super(reason);
  }
}

export interface Ask {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  json?: unknown;
  body?: BodyInit;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** One request; a refusal is thrown in the server's own words. */
export async function send(path: string, { method, json, body, headers, signal }: Ask = {}): Promise<Response> {
  const { server, headers: ours } = config();
  let answer: Response;
  try {
    answer = await fetch(server + path, {
      method: method ?? (json !== undefined || body ? 'POST' : 'GET'),
      headers: { ...(await ours?.()), ...(json !== undefined && { 'content-type': 'application/json' }), ...headers },
      body: json === undefined ? body : JSON.stringify(json),
      signal,
    });
  } catch (e) {
    if (signal?.aborted) throw e;
    throw new Refused(0, 'offline', 'The server can’t be reached right now.');
  }
  if (answer.ok) return answer;
  const said = (await answer.json().catch(() => null))?.detail;
  throw new Refused(
    answer.status,
    said?.code ?? 'http',
    typeof said?.reason === 'string' ? said.reason : `The server answered with an error (${answer.status}).`,
    said?.fix,
  );
}

export async function call<T>(path: string, ask?: Ask): Promise<T> {
  const answer = await send(path, ask);
  return (answer.status === 204 ? undefined : await answer.json()) as T;
}

/** Why something did not work, for a person. */
export const why = (e: unknown) => (e instanceof Error ? e.message : String(e));
