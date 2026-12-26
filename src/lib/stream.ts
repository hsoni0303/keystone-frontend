/* A run's stream: AG-UI over server-sent events. Keystone's own are CUSTOM events named `keystone.…`. */
export type StreamEvent = Record<string, unknown> & { type: string };
export interface Told {
  agent: string | null;
  call_id: string | null;
  at: string;
  data: Record<string, unknown>;
}

/** Each event with its number, from which one can attach again. */
export async function* events(answer: Response): AsyncGenerator<[number, StreamEvent]> {
  const from = answer.body!.pipeThrough(new TextDecoderStream()).getReader();
  let rest = '';
  for (;;) {
    const { done, value } = await from.read();
    if (done) return;
    const parts = (rest + value.replaceAll('\r', '')).split('\n\n');
    rest = parts.pop()!;
    for (const part of parts) {
      let id = 0;
      const data = [];
      for (const line of part.split('\n')) {
        if (line.startsWith('id:')) id = Number(line.slice(3));
        if (line.startsWith('data:')) data.push(line.slice(5).trimStart());
      }
      if (data.length) yield [id, JSON.parse(data.join('\n'))];
    }
  }
}

/** The name of an event: `TOOL_CALL_RESULT`, or `workflow.started` for keystone's own. */
export const nameOf = (e: StreamEvent) => (e.type === 'CUSTOM' ? String(e.name).replace(/^keystone\./, '') : e.type);

export function parsed(json: unknown): unknown {
  if (typeof json !== 'string') return json;
  try {
    return JSON.parse(json);
  } catch {
    return undefined;
  }
}
