/* Speaking instead of typing: a recording becomes text in the composer, or the person talks with the agents live. */
import { MicIcon, MicOffIcon, PhoneOffIcon, SquareIcon, XIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { call, why } from '@/lib/api';
import { hangUp, mute, useCall, type CallState } from '@/lib/call';
import { cn, lasted } from '@/lib/format';
import { Button, Icon, useNow } from '@/ui';

const LONGEST = 5 * 60_000;

/** The microphone's button, and while it records: the level, the time, and what to do with it. */
export function Dictate({ write, busy }: { write: (text: string) => void; busy: (on: boolean) => void }) {
  const [state, setState] = useState<'off' | 'on' | 'reads'>('off');
  const [level, setLevel] = useState<number[]>([]);
  const [since, setSince] = useState(0);
  const line = useRef<{ stop: (keep: boolean) => void } | null>(null);
  useEffect(() => busy(state !== 'off'), [state, busy]);
  useEffect(() => () => line.current?.stop(false), []);

  async function start() {
    let mic: MediaStream;
    try {
      mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch {
      return void toast.error('The microphone is not allowed here. Your browser’s settings for this page can change that.');
    }
    const recorder = new MediaRecorder(mic);
    const pieces: Blob[] = [];
    const sound = new AudioContext();
    const ear = sound.createAnalyser();
    ear.fftSize = 512;
    sound.createMediaStreamSource(mic).connect(ear);
    const now = new Uint8Array(ear.fftSize);
    const began = Date.now();
    const meter = setInterval(() => {
      ear.getByteTimeDomainData(now);
      const loud = Math.sqrt(now.reduce((sum, v) => sum + ((v - 128) / 128) ** 2, 0) / now.length);
      setLevel(was => [...was.slice(-47), Math.min(1, loud * 5)]);
      setSince(Date.now() - began);
      if (Date.now() - began > LONGEST) stop(true);
    }, 70);
    let keep = false;
    const stop = (k: boolean) => {
      keep = k;
      if (recorder.state !== 'inactive') recorder.stop();
    };
    recorder.ondataavailable = e => pieces.push(e.data);
    recorder.onstop = async () => {
      clearInterval(meter);
      mic.getTracks().forEach(t => t.stop());
      void sound.close();
      line.current = null;
      setLevel([]);
      if (!keep) return setState('off');
      setState('reads');
      try {
        const type = recorder.mimeType || 'audio/webm';
        const { text } = await call<{ text: string }>('/speech/transcribe', { body: new Blob(pieces, { type }), headers: { 'content-type': type } });
        if (text.trim()) write(text.trim());
        else toast('Nothing was heard.');
      } catch (e) {
        toast.error(why(e));
      }
      setState('off');
    };
    recorder.start();
    line.current = { stop };
    setSince(0);
    setState('on');
  }

  if (state === 'off') return <Icon name="Speak" onClick={() => void start()}><MicIcon /></Icon>;
  return (
    <div role="status" className="rise flex min-w-0 flex-1 items-center gap-2">
      <Icon name="Throw it away" onClick={() => line.current?.stop(false)} disabled={state === 'reads'}><XIcon /></Icon>
      <span aria-hidden className="flex h-8 min-w-0 flex-1 items-center justify-end gap-[3px] overflow-hidden">
        {level.map((v, i) => <i key={i} className="w-[3px] shrink-0 rounded-full bg-accent" style={{ height: `${10 + v * 90}%` }} />)}
      </span>
      <span className="nums text-[13px] text-quiet">{state === 'reads' ? 'Writing it down' : lasted(since)}</span>
      <Button small look="solid" onClick={() => line.current?.stop(true)} disabled={state === 'reads'}><SquareIcon className="size-3! fill-current" /> Done</Button>
    </div>
  );
}

const NOW: Record<CallState, string> = {
  calls: 'Calling', listening: 'Listening', hearing: 'Hearing you', thinking: 'Working on it', speaking: 'Speaking',
};
/** A call, in the place of the line to type in. The chat over it shows the work and the whole answer. */
export function CallBar() {
  const { state, words, since, muted, level } = useCall();
  const now = useNow(!!state);
  useEffect(() => {
    const leave = (e: KeyboardEvent) => e.key === 'Escape' && !e.defaultPrevented && hangUp();
    addEventListener('keydown', leave);
    return () => removeEventListener('keydown', leave);
  }, []);
  if (!state) return null;
  return (
    <section aria-label="Call" className="rise grid gap-3 rounded-[20px] border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid size-10 shrink-0 place-items-center">
          <i
            className={cn('size-6 rounded-full transition-transform duration-100', state === 'speaking' ? 'bg-accent' : 'bg-accent/35', state === 'thinking' && 'motion-safe:animate-pulse')}
            style={{ transform: `scale(${1 + (state === 'thinking' ? 0 : level) * 0.65})` }}
          />
        </span>
        <span className="min-w-0 flex-1">
          <span role="status" className="block font-medium">{muted ? 'Your microphone is off' : NOW[state]}</span>
          <span className="nums block text-[13px] text-quiet">{lasted(Math.max(0, now - since))}</span>
        </span>
        <Icon name={muted ? 'Switch the microphone on' : 'Switch the microphone off'} look={muted ? 'soft' : 'quiet'} aria-pressed={muted} onClick={mute}>
          {muted ? <MicOffIcon /> : <MicIcon />}
        </Icon>
        <Button look="bad" onClick={hangUp}><PhoneOffIcon /> Hang up</Button>
      </div>
      {words && (
        <p className={cn('line-clamp-3 min-h-[1.5em]', words.who === 'you' && 'text-quiet')}>
          <span className="sr-only">{words.who === 'you' ? 'You: ' : 'Answer: '}</span>{words.text}
        </p>
      )}
    </section>
  );
}
