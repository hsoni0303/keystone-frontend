/* A live call: the microphone goes to the server as it is heard, and its voice comes back. What is said is an ordinary
   question in the open chat, so the chat shows the work and the whole answer as always. */
import { toast } from 'sonner';
import { create } from 'zustand';
import { call, why } from './api';
import { keepUp, useChat } from './chat';
import { config } from './config';

export type CallState = 'calls' | 'listening' | 'hearing' | 'thinking' | 'speaking';
interface Call {
  state: CallState | null;
  /** What they said so far, or what is being said to them. */
  words: { who: 'you' | 'it'; text: string } | null;
  since: number;
  muted: boolean;
  /** How loud the microphone is now, 0 to 1. */
  level: number;
  /** Why the last call ended or did not begin, for a person. */
  ended: string | null;
}
const OFF: Call = { state: null, words: null, since: 0, muted: false, level: 0, ended: null };
export const useCall = create<Call>(() => OFF);
const { getState: get, setState: set } = useCall;

const WHY: Record<string, string> = {
  quiet: 'The call ended because nobody spoke.',
  time: 'The call reached its longest time.',
  another: 'You began another call.',
  signed_out: 'Sign in again to call.',
  stopping: 'The server restarts. Call again in a moment.',
  failed: 'The call broke off.',
};
const RATE = 16_000;
const MOMENT = 640; // samples: 40 ms

/** Runs beside the page: brings the microphone to 16,000 samples a second, whatever the machine's own rate is. */
const EAR = `registerProcessor('ear', class extends AudioWorkletProcessor {
  constructor() { super(); this.out = new Int16Array(${MOMENT}); this.n = 0; this.at = 0; this.sum = 0; this.count = 0 }
  process([[sound]]) {
    for (const s of sound ?? []) {
      this.sum += s; this.count++; this.at += ${RATE} / sampleRate;
      if (this.at < 1) continue;
      this.at -= 1;
      this.out[this.n++] = Math.max(-1, Math.min(1, this.sum / this.count)) * 32767;
      this.sum = this.count = 0;
      if (this.n === ${MOMENT}) { this.port.postMessage(this.out.slice().buffer); this.n = 0 }
    }
    return true;
  }
})`;

let end: ((why?: string) => void) | null = null;
export const hangUp = () => end?.();
export const mute = () => set(s => ({ muted: !s.muted, level: 0 }));

export async function startCall(agent?: string) {
  if (get().state) return;
  set({ ...OFF, state: 'calls', since: Date.now() });
  let mic: MediaStream | undefined;
  let sound: AudioContext | undefined;
  let line: WebSocket | undefined;
  let over = false;
  end = because => {
    if (over) return;
    over = true;
    end = null;
    if (line?.readyState === WebSocket.OPEN) line.send('{"type":"end"}');
    line?.close();
    mic?.getTracks().forEach(t => t.stop());
    void sound?.close();
    set({ ...OFF, ended: because ?? null });
  };
  const here = end;
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  } catch {
    return here('The microphone is not allowed here. Your browser’s settings for this page can change that.');
  }
  try {
    const thread = useChat.getState().thread;
    const there = await call<{ ticket: string; path: string; thread_id: string; plays: { rate: number } }>('/calls', {
      json: thread ? { thread_id: thread } : { agent },
    });
    if (over) return mic.getTracks().forEach(t => t.stop());
    sound = new AudioContext();
    const module = URL.createObjectURL(new Blob([EAR], { type: 'text/javascript' }));
    await sound.audioWorklet.addModule(module);
    URL.revokeObjectURL(module);
    if (over) return;
    const ear = new AudioWorkletNode(sound, 'ear', { numberOfOutputs: 0 });
    sound.createMediaStreamSource(mic).connect(ear);
    const mouth = player(sound, there.plays.rate);
    line = new WebSocket(config().server.replace(/^http/, 'ws') + there.path);
    line.binaryType = 'arraybuffer';
    line.onopen = () => line!.send(JSON.stringify({ type: 'start', ticket: there.ticket }));
    line.onclose = () => here('The call broke off.');
    ear.port.onmessage = ({ data }: MessageEvent<ArrayBuffer>) => {
      if (line!.readyState !== WebSocket.OPEN || get().state === 'calls') return;
      const { muted } = get();
      line!.send(muted ? new ArrayBuffer(data.byteLength) : data);
      if (!muted) set({ level: loud(new Int16Array(data)) });
    };
    line.onmessage = ({ data }: MessageEvent<ArrayBuffer | string>) => {
      if (typeof data !== 'string') return mouth.play(data);
      const said = JSON.parse(data) as { type: string; state?: CallState; text?: string; final?: boolean; why?: string; reason?: string; fix?: string | null };
      switch (said.type) {
        case 'ready': return set({ state: 'listening' });
        case 'state':
          set({ state: said.state! });
          return said.state === 'thinking' ? void keepUp(there.thread_id) : undefined;
        case 'heard': return set({ words: { who: 'you', text: said.text! } });
        case 'saying': return set({ words: { who: 'it', text: said.text! } });
        case 'hush': return mouth.hush();
        case 'answer':
        case 'waits': return void keepUp(there.thread_id, 0);
        case 'error':
          toast.error([said.reason, said.fix].filter(Boolean).join(' '));
          return void keepUp(there.thread_id, 0);
        case 'ended': return here(WHY[said.why!]);
      }
    };
  } catch (e) {
    here(why(e));
  }
}

const loud = (moment: Int16Array) => Math.min(1, (Math.sqrt(moment.reduce((sum, v) => sum + v * v, 0) / moment.length) / 32768) * 6);

/** Plays pieces one after the other without a gap, and is silent at once when asked to be. */
export function player(sound: AudioContext, rate: number) {
  let next = 0;
  let playing: AudioBufferSourceNode[] = [];
  return {
    play(data: ArrayBuffer) {
      const samples = new Int16Array(data, 0, data.byteLength >> 1);
      if (!samples.length) return;
      const piece = sound.createBuffer(1, samples.length, rate);
      piece.getChannelData(0).set(Float32Array.from(samples, v => v / 32768));
      const node = sound.createBufferSource();
      node.buffer = piece;
      node.connect(sound.destination);
      next = Math.max(next, sound.currentTime + 0.03);
      node.start(next);
      next += piece.duration;
      playing.push(node);
      node.onended = () => (playing = playing.filter(n => n !== node));
    },
    hush() {
      playing.forEach(n => n.stop());
      playing = [];
      next = 0;
    },
  };
}
