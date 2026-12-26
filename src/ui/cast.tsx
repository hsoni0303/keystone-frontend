/* Who an agent can be: wizards and travellers of the stars. They share one skeleton, so all of them move alike (cast.css); each
   has a face, clothes, something in the hand, and a spell of its own. In lists only the head is drawn. */
import { useEffect, useId, useState, type CSSProperties, type ReactNode } from 'react';
import { COLOURS, type Look } from '@/lib/companion';
import { cn } from '@/lib/format';
import { Clay } from './clay';
import type { Mood } from './figure';
import './cast.css';

/** What the parts of one figure are drawn with. */
interface Draw {
  base: string;
  /** The person's colour in another one: how much of it, in per cent. */
  mix: (much: number, other: string) => string;
  big?: string;
  fine?: string;
  mood: Mood | Act;
}
interface Person {
  robe: string;
  cloak: string;
  skin: string;
  light: string;
  holds: 'staff' | 'wand' | 'blade' | 'cane' | 'nothing';
  wood?: string;
  spell?: 'runes' | 'comets' | 'pages' | 'stars' | 'fizz' | 'shield' | 'bolts' | 'stones';
  /** Over the robe. */
  dress?: ReactNode;
  /** In the other hand. */
  other?: ReactNode;
  head: ReactNode;
  /** Outlines of a cloak and a robe of its own, and hands, drawn around 0, 0. */
  cut?: { cloak: string; robe: string };
  hands?: [holding: ReactNode, open: ReactNode];
  /** Where only the head is drawn. */
  crop: string;
  /** How tall, where 1 is a grown-up. */
  tall?: number;
}
const GOLD = '#d3a94f';
const LEATHER = '#7d4d30';
const SKIN = '#e9ba98';
const STAR = 'M0-6C.8-1.4 1.4-.8 6 0 1.4 .8 .8 1.4 0 6-.8 1.4-1.4 .8-6 0-1.4-.8-.8-1.4 0-6Z';
const HAT = '37 -3 128 128', BARE = '50 22 100 100';

/** Two eyes that blink, look around, and shut. */
const Eyes = ({ d, y = 88, apart = 11, ink = '#22303c', rx = 4, ry = 5.4 }: { d: Draw; y?: number; apart?: number; ink?: string; rx?: number; ry?: number }) => {
  const [a, b] = [100 - apart, 100 + apart];
  return (
    <g className="fig-look">
      {d.mood === 'asleep' || d.mood === 'done' || d.mood === 'blocked'
        ? <path fill="none" stroke="#1d1712" strokeWidth="3" strokeLinecap="round" d={[a, b].map(x => `M${x - 6} ${y}q6 ${d.mood === 'done' ? -7 : 5} 12 0`).join('')} />
        : <g className="fig-eyes">{[a, b].map(x => <g key={x}><ellipse cx={x} cy={y} rx={rx} ry={ry} fill={ink} /><circle cx={x + 1.5} cy={y - 2} r="1.4" fill="#fff" /></g>)}</g>}
    </g>
  );
};
/** The head of somebody without a beard. */
const Face = ({ d, skin = SKIN, mouth = 'M92 105q8 6 16 0', cheeks = true }: { d: Draw; skin?: string; mouth?: string; cheeks?: boolean }) => (
  <>
    <path d="M90 104h20v18q-10 6-20 0z" fill={skin} filter={d.fine} />
    <circle cx="67" cy="90" r="7" fill={skin} filter={d.fine} /><circle cx="133" cy="90" r="7" fill={skin} filter={d.fine} />
    <ellipse cx="100" cy="84" rx="33" ry="31" fill={skin} filter={d.fine} />
    {cheeks && <><ellipse cx="79" cy="99" rx="6" ry="3.6" fill="#e5836f" opacity=".38" /><ellipse cx="121" cy="99" rx="6" ry="3.6" fill="#e5836f" opacity=".38" /></>}
    <path d="M97 97q3 2.5 6 0" fill="none" stroke="#0004" strokeWidth="2" strokeLinecap="round" /><path d={mouth} fill="none" stroke="#7c3f35" strokeWidth="2.4" strokeLinecap="round" />
  </>
);
const Brows = ({ colour, w = 3.4, d = 'M80 77q7-5 14-1M120 77q-7-5-14-1' }: { colour: string; w?: number; d?: string }) => <path className="wiz-brows" d={d} fill="none" stroke={colour} strokeWidth={w} strokeLinecap="round" />;
const Belt = ({ d, colour = LEATHER, buckle = GOLD }: { d: Draw; colour?: string; buckle?: string }) => (
  <g filter={d.fine}><path d="M60 171Q100 182 140 171L141.5 179Q100 190.5 58.5 179Z" fill={colour} /><rect x="93.5" y="175" width="13" height="12" rx="3" fill="none" stroke={buckle} strokeWidth="2.8" /></g>
);
/** A robe that stands open over what is worn under it. */
const Open = ({ d, under, lining }: { d: Draw; under: string; lining: string }) => (
  <g><path d="M86 116L74 219Q100 226 126 219L114 116Z" fill={lining} filter={d.fine} /><path d="M89 114L82 219Q100 224 118 219L111 114Z" fill={under} filter={d.fine} /></g>
);
const Moustache = ({ d, colour }: { d: Draw; colour: string }) => <path d="M100 102C92 97 82 100 73 113 84 116 95 113 100 107 105 113 116 116 127 113 118 100 108 97 100 102Z" fill={colour} filter={d.fine} />;
const Nose = ({ d, colour = '#dfa583' }: { d: Draw; colour?: string }) => <path d="M100 85c-4 5-8 9-7 14 1 4 13 4 14 0 1-5-3-9-7-14z" fill={colour} filter={d.fine} />;

const CAST: Record<Look['who'], (d: Draw) => Person> = {
  wanderer: d => ({
    robe: d.mix(26, '#64666b'), cloak: d.mix(16, '#4a4a4d'), skin: SKIN, light: d.mix(35, '#6cb8ff'), holds: 'staff', spell: 'runes', crop: HAT,
    dress: (
      <g filter={d.fine}>
        <path d="M127 112Q104 150 70 184" fill="none" stroke={LEATHER} strokeWidth="4.5" /><path d="M60 171Q100 182 140 171L141.5 179Q100 190.5 58.5 179Z" fill={LEATHER} /><path d="M112 180l8-1 3 23-6 4-5-3z" fill="#6e4229" />
        <rect x="103.5" y="175" width="13" height="12" rx="3" fill="none" stroke={GOLD} strokeWidth="2.8" />
        <path d="M56 180q14-4 28 1 3 14 0 26-14 5-28-1-3-13 0-26z" fill="#8a5636" /><path d="M54.5 180q15-5 30.5 1 2 9-1 12-14 6-28-1-3-4-1.5-12z" fill="#97603d" /><circle cx="70" cy="195" r="2.2" fill={GOLD} />
      </g>
    ),
    head: (
      <>
        <path d="M73 74C58 92 54 118 61 140 72 137 80 120 82 96ZM127 74C142 92 146 118 139 140 128 137 120 120 118 96Z" fill="#c3c5cb" filter={d.fine} /><ellipse cx="100" cy="86" rx="28" ry="22" fill={SKIN} filter={d.fine} />
        <Eyes d={d} />
        <g className="wiz-beard"><path d="M73 96C65 120 70 142 82 154 84 151 86 151 87 153 90 164 96 173 104 180 104 173 107 168 111 162 113 162 114 160 115 156 131 144 135 120 127 96 118 104 108 104 100 104S82 104 73 96Z" fill="#d5d6da" filter={d.fine} /><path d="M80 112q0 18 8 32M91 114q-1 24 6 46M103 114q2 26 1 50M114 114q0 20-5 38M122 110q0 16-6 30" fill="none" stroke="#9fa1ab" strokeWidth="1.7" strokeLinecap="round" /></g>
        <g filter={d.fine}><path d="M108 108C124 110 134 122 146 126" fill="none" stroke="#5d3b25" strokeWidth="3.6" strokeLinecap="round" /><path d="M142 117q7-3 14 0c1 8-1 15-7 15s-8-7-7-15z" fill="#6d452b" /><ellipse cx="149" cy="117" rx="7" ry="2.2" fill="#2d1c12" /></g>
        <Moustache d={d} colour="#eceded" /><Nose d={d} /><Brows colour="#eceded" w={5.5} d="M80 82Q87 74 96 80M120 82Q113 74 104 80" />
        <g className="wiz-hat">
          <path d="M63 72C70 54 77 38 85 24 91 12 102 3 116 3 127 3 136 10 137 19 130 15 122 17 120 24 122 40 130 58 137 72Z" fill={d.mix(14, '#655547')} filter={d.big} /><path d="M83 30q10 6 22 2M78 41q14 7 30 1" fill="none" stroke="#0004" strokeWidth="2" strokeLinecap="round" /><path d="M65 67Q100 57 135 67" fill="none" stroke="#3f3027" strokeWidth="6" />
          <path d="M37 80C50 62 150 60 164 76 169 83 161 88 151 84 126 74 76 75 50 87 40 91 32 87 37 80Z" fill={d.mix(14, '#655547')} filter={d.big} />
        </g>
        <g className="wiz-smoke" fill="none" stroke="var(--ks-quiet)" strokeWidth="2.2">{[0, 1, 2].map(n => <ellipse key={n} cx="150" cy="108" rx="5" ry="3" />)}</g>
      </>
    ),
  }),
  student: d => {
    const scarf = `oklch(from ${d.base} calc(l - .2) calc(c * 1.25 + .04) h)`;
    return {
      robe: '#2c2f3a', cloak: '#22242d', skin: SKIN, light: '#ffb84a', holds: 'wand', wood: '#6b4527', spell: 'comets', crop: BARE,
      dress: (
        <>
          <Open d={d} under="#8b909c" lining={scarf} />
          <g filter={d.fine}><path d="M108 128l17-4 6 48-17 4z" fill={scarf} /><path d="M69 111Q100 126 131 111L135 126Q100 144 65 126Z" fill={scarf} /></g>
          <path d="M110.5 142l17-4M113 160l17-4M79 116l-4 14M93 120l-2 16M108 120l3 16M122 116l5 13" stroke="#f3dfa6" strokeWidth="5" />
        </>
      ),
      head: (
        <>
          <path d="M62 90C54 58 70 32 101 31 134 31 146 60 138 90Z" fill="#241c1b" /><Face d={d} />
          <Eyes d={d} apart={13} ink="#2f6b46" /><Brows colour="#241c1b" d="M78 74q8-5 15 0M122 74q-8-5-15 0" />
          <path d="M64 84C59 58 72 42 86 37L77 25 93 31 99 17 108 30 121 21 120 34 135 34 126 44C138 54 141 70 135 86 132 76 127 70 121 66L122 74 112 64 109 72 99 62 94 71 85 63 82 73 76 68C70 72 66 78 64 84Z" fill="#2b2120" filter={d.fine} />
          <g fill="#ffffff2b" stroke="#23242c" strokeWidth="2.6"><circle cx="86.5" cy="88" r="11.5" /><circle cx="113.5" cy="88" r="11.5" /><path d="M98 87q2-2 4 0" fill="none" /></g>
        </>
      ),
    };
  },
  scholar: d => ({
    robe: '#2f2c3b', cloak: '#25232f', skin: '#e3ac86', light: d.mix(45, '#a58bff'), holds: 'wand', wood: '#a9784a', spell: 'pages', crop: '38 18 124 124',
    dress: <><Open d={d} under="#a6a2ad" lining={d.mix(80, '#5a3f7a')} /><path d="M91 118l9 12 9-12" fill="none" stroke="#f5f3f0" strokeWidth="6" strokeLinejoin="round" /><path d="M97 128h6l4 34-7 8-7-8z" fill={d.mix(75, '#5a3f7a')} filter={d.fine} /></>,
    other: <g transform="rotate(-10 146 160)" filter={d.fine}><rect x="127" y="142" width="36" height="44" rx="4" fill={d.mix(60, '#7a2f3d')} /><path d="M160 145v38h-30" fill="none" stroke="#f4ead2" strokeWidth="4" /><path d="M136 153h17M136 160h11" stroke={GOLD} strokeWidth="2.6" strokeLinecap="round" /></g>,
    head: (
      <>
        <path className="wiz-beard" d="M50 132C36 120 40 100 50 88 44 58 68 27 100 27S156 58 150 88C160 100 164 120 150 132 142 141 131 136 126 126H74C69 136 58 141 50 132Z" fill="#7b4a2a" filter={d.big} />
        <path d="M54 124q-6-12 2-26M62 130q-4-14 3-28M146 124q6-12-2-26M138 130q4-14-3-28" fill="none" stroke="#59331b" strokeWidth="2.2" strokeLinecap="round" />
        <Face d={d} skin="#e3ac86" mouth="M91 104q9 8 18 0" /><Eyes d={d} apart={13} ink="#4a2f1d" ry={6} /><path d="M80 82l-4-3M120 82l4-3" stroke="#2f1d12" strokeWidth="2.4" strokeLinecap="round" /><Brows colour="#5d371e" />
        <path d="M64 88C61 58 76 39 101 39 126 39 139 58 136 88 128 80 116 68 109 52 98 70 80 80 64 88Z" fill="#8a5531" filter={d.fine} /><path d="M108 52q-8 16-28 24M112 56q8 14 18 22" fill="none" stroke="#653a1f" strokeWidth="2" strokeLinecap="round" />
      </>
    ),
  }),
  headmaster: d => ({
    robe: d.mix(30, '#6a45a6'), cloak: d.mix(20, '#4b2f7d'), skin: '#edc2a3', light: '#ffcf5c', holds: 'wand', wood: '#5a4636', spell: 'stars', crop: '35 0 130 130',
    dress: <>{[[72, 196], [90, 208], [118, 204], [132, 186], [64, 214]].map(([x, y]) => <path key={x} d={STAR} transform={`translate(${x} ${y}) scale(.95)`} fill="#f0cd72" />)}<Belt d={d} colour="#432a6b" /></>,
    head: (
      <>
        <path d="M72 74C54 96 50 134 58 168 72 162 80 126 82 96ZM128 74C146 96 150 134 142 168 128 162 120 126 118 96Z" fill="#c9ccd6" filter={d.fine} /><ellipse cx="100" cy="86" rx="28" ry="23" fill="#edc2a3" filter={d.fine} /><Eyes d={d} y={85} ink="#3f78b5" />
        <g className="wiz-beard"><path d="M73 96C64 128 74 164 90 190 95 200 100 208 105 212 108 202 114 192 119 182 133 158 136 126 127 96 118 104 108 104 100 104S82 104 73 96Z" fill="#dfe1ea" filter={d.fine} /><path d="M81 114q0 32 13 66M92 116q0 40 8 76M104 116q3 40 2 74M115 114q2 30-5 62" fill="none" stroke="#a7abbc" strokeWidth="1.7" strokeLinecap="round" /><path d="M89 172q12 5 23-1" fill="none" stroke={GOLD} strokeWidth="4" strokeLinecap="round" /></g>
        <Moustache d={d} colour="#f1f2f7" /><Nose d={d} /><Brows colour="#eceef4" w={5} d="M79 77Q87 70 95 76M121 77Q113 70 105 76" /><path d="M78 88h19a9.5 9.5 0 0 1-19 0zM103 88h19a9.5 9.5 0 0 1-19 0zM97 88h6" fill="#ffffff30" stroke={GOLD} strokeWidth="2.2" />
        <g className="wiz-hat"><path d="M71 70C72 46 78 24 83 13 95 4 112 5 121 13 126 26 130 48 130 70 112 78 88 78 71 70Z" fill={d.mix(30, '#6a45a6')} filter={d.big} /><path d="M70 71Q100 82 131 71L130 60Q100 71 71 60Z" fill="#4b2f7d" /><path d="M74 66Q100 75 127 66" fill="none" stroke="#f0cd72" strokeWidth="2.4" strokeDasharray="1 6" strokeLinecap="round" /><path d={STAR} transform="translate(100 38) scale(1.7)" fill="#f0cd72" /><path d="M120 14q15 5 15 23" fill="none" stroke={GOLD} strokeWidth="2.4" /><path d="M131 36h8l1 15h-10z" fill={GOLD} /></g>
      </>
    ),
  }),
  tinkerer: d => {
    const knit = `oklch(from ${d.base} calc(l - .22) calc(c * 1.2 + .05) h)`;
    return {
      robe: '#38332f', cloak: '#2b2724', skin: '#f0c4a4', light: '#ff9d4d', holds: 'wand', wood: '#94683f', spell: 'fizz', crop: BARE,
      dress: <><path d="M84 114L72 219Q100 227 128 219L116 114Z" fill={knit} filter={d.fine} /><path d="M81 136l5 5 5-5 5 5 5-5 5 5 5-5 5 5M79 158l5 5 5-5 5 5 5-5 5 5 5-5 5 5 5-5M77 180l5 5 6-5 5 5 6-5 5 5 6-5 5 5 6-5" fill="none" stroke="#f6e3bd" strokeWidth="2.6" strokeLinejoin="round" /><path d="M85 115Q100 126 115 115" fill="none" stroke={knit} strokeWidth="9" strokeLinecap="round" filter={d.fine} /></>,
      head: (
        <>
          <path d="M63 90C57 60 72 34 101 34S145 60 137 90Z" fill="#a9481d" /><Face d={d} skin="#f0c4a4" mouth="M90 104q12 9 20-2" /><Eyes d={d} apart={13} ink="#3c6c9c" /><Brows colour="#b9531f" d="M79 75q8-6 15-2M121 73q-8-6-15 1" />
          {[[78, 95], [83, 99], [88, 96], [112, 96], [117, 99], [122, 95]].map(([x, y]) => <circle key={x} cx={x} cy={y} r="1.3" fill="#c5773f" />)}
          <path d="M65 84C58 54 78 33 104 33 116 26 128 32 126 39 140 46 141 68 135 86 131 72 124 64 114 60 104 70 88 66 80 60 72 66 67 74 65 84Z" fill="#cf6127" filter={d.fine} /><path d="M80 58q8-14 24-16M96 62q12-3 18-14" fill="none" stroke="#a2461c" strokeWidth="2.2" strokeLinecap="round" />
        </>
      ),
    };
  },
  deputy: d => ({
    robe: d.mix(18, '#1d6b50'), cloak: d.mix(12, '#134a38'), skin: '#ecc3a6', light: '#66e0a8', holds: 'wand', wood: '#3a2a22', spell: 'shield', crop: HAT,
    dress: <><path d="M92 124L88 222M108 124L112 222" stroke="#0e3b2c" strokeWidth="3" /><path d="M78 113Q100 134 122 113L126 121Q100 146 74 121Z" fill="#0f3d2f" filter={d.fine} /><circle cx="100" cy="133" r="5.5" fill={GOLD} filter={d.fine} /><Belt d={d} colour="#0f3d2f" /></>,
    head: (
      <>
        <path d="M66 74C60 92 62 106 70 114L80 92ZM134 74C140 92 138 106 130 114L120 92Z" fill="#6b625f" filter={d.fine} /><path d="M90 108h20v14q-10 6-20 0z" fill="#ecc3a6" /><path d="M71 82C71 104 84 118 100 118S129 104 129 82Z" fill="#ecc3a6" filter={d.fine} />
        <Eyes d={d} apart={12} y={90} ry={4.6} ink="#2d4a3d" /><Brows colour="#5a5250" d="M79 82l14-2M121 82l-14-2" /><g fill="#ffffff2b" stroke="#2b2b30" strokeWidth="2.4"><rect x="77.5" y="82.5" width="20" height="14.5" rx="3" /><rect x="102.5" y="82.5" width="20" height="14.5" rx="3" /><path d="M97.5 88h5" /></g>
        <path d="M97 101q3 2 6 0" fill="none" stroke="#0004" strokeWidth="2" strokeLinecap="round" /><path d="M93 109h14" stroke="#8b4a44" strokeWidth="2.6" strokeLinecap="round" />
        <g className="wiz-hat"><path d="M65 72C76 50 88 24 97 3 100-4 106-3 107 4 112 28 124 52 136 72Z" fill={d.mix(12, '#1b2a28')} filter={d.big} /><path d="M68 67Q100 58 133 67" fill="none" stroke="#1d6b50" strokeWidth="7" /><path d="M39 79C54 64 146 64 161 79 166 85 158 89 149 85 122 77 78 77 51 85 42 89 34 85 39 79Z" fill={d.mix(12, '#1b2a28')} filter={d.big} /></g>
      </>
    ),
  }),
  shadow: d => ({
    robe: d.mix(10, '#1d2126'), cloak: d.mix(6, '#0c0e11'), skin: '#d3d9cf', light: '#4fe07c', holds: 'wand', wood: '#e8e2cf', spell: 'bolts', crop: '46 16 108 108',
    // torn at the hem, and he does not touch the ground
    cut: {
      cloak: 'M76 106C52 118 42 160 20 206L36 200 34 222 50 206 56 228 68 210 78 230 88 212 100 231 111 212 122 230 131 210 144 227 149 205 166 221 163 200 181 206C158 160 148 118 124 106Z',
      robe: 'M82 108C70 132 64 172 56 206L66 201 70 219 80 206 88 223 97 208 105 224 114 207 123 220 130 202 144 207C136 172 130 132 118 108Z',
    },
    hands: [
      <g key="a"><circle r="6" fill="#d3d9cf" filter={d.fine} /><path d="M-6-4L5-7M-7 0L6-3M-6 4L6 1M-4 7L4 5" stroke="#d3d9cf" strokeWidth="3" strokeLinecap="round" /><path d="M-5-2L5-5M-5 2L5-1" stroke="#8f998f" strokeWidth=".9" /></g>,
      <g key="b" strokeLinecap="round"><path d="M-5 0L-9 13-7 19M-1 2L-3 17-1 23M3 1L5 16 8 21M5-2L12 8 16 11" fill="none" stroke="#d3d9cf" strokeWidth="3.2" strokeLinejoin="round" /><circle r="6" fill="#d3d9cf" filter={d.fine} /><path d="M-7 19l1 3M-1 23l1 3M8 21l2 3M16 11l3 1" stroke="#59635a" strokeWidth="1.8" /></g>,
    ],
    dress: (
      <>
        <path d="M91 118C86 150 82 184 80 206M109 118C114 150 118 184 121 206M100 126V208" fill="none" stroke="#000" strokeOpacity=".5" strokeWidth="2.6" strokeLinecap="round" /><path d="M86 122C80 152 74 180 68 201M114 122C121 152 126 180 133 201" fill="none" stroke="#59626c" strokeOpacity=".55" strokeWidth="1.6" strokeLinecap="round" />
        <path d="M74 142Q98 160 127 139M70 168Q100 188 131 164" fill="none" stroke="#59626c" strokeOpacity=".4" strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
    head: (
      <>
        <path d="M91 104h18l3 22q-12 9-24 0z" fill="#aeb7ab" /><path d="M94 106l-2 18M106 106l2 18M100 110v14" stroke="#79847a" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M67 66C65 38 80 22 100 22S135 38 133 66C133 78 128 85 126 95 122 110 111 120 100 120S78 110 74 95C72 85 67 78 67 66Z" fill="#d3d9cf" filter={d.big} />
        <path d="M71 86C80 92 85 101 86 113 78 108 73 98 71 86ZM129 86C120 92 115 101 114 113 122 108 127 98 129 86Z" fill="#7d897f" opacity=".6" />
        <path d="M71 74Q83 68 97 82 96 92 86 91 74 88 71 74ZM129 74Q117 68 103 82 104 92 114 91 126 88 129 74Z" fill="#59645c" opacity=".75" />
        {d.mood === 'asleep' || d.mood === 'blocked' ? <path d="M77 83q8 5 17 2M123 83q-8 5-17 2" fill="none" stroke="#1d1712" strokeWidth="2.6" strokeLinecap="round" /> : (
          <g className="fig-look"><g className="fig-eyes"><path d="M76 80Q84 74 95 85 84 90 76 80ZM124 80Q116 74 105 85 116 90 124 80Z" fill="#f6d9c4" /><circle cx="86" cy="82" r="4.2" fill="#d8231d" /><circle cx="114" cy="82" r="4.2" fill="#d8231d" /><path d="M86 78.4v7.2M114 78.4v7.2" stroke="#210505" strokeWidth="1.9" strokeLinecap="round" /><circle cx="87.4" cy="80.4" r=".9" fill="#fff" /><circle cx="115.4" cy="80.4" r=".9" fill="#fff" /></g></g>
        )}
        <path className="wiz-brows" d="M71 71Q84 67 98 81M129 71Q116 67 102 81" fill="none" stroke="#8b968c" strokeWidth="4.4" strokeLinecap="round" /><path d="M97 80v6M103 80v6" stroke="#8b968c" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M95.5 92q-1.5 5 1 7M104.5 92q1.5 5-1 7" fill="none" stroke="#2c352e" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M86 107Q100 103 114 106 101 112 86 107Z" fill="#4a2f33" /><path d="M88 107.5Q100 106 112 106.5" fill="none" stroke="#e6e2d2" strokeWidth="1.3" strokeDasharray="2 1.2" /><path d="M85 107l-3-3M115 106l3-3M95 114q5 2 10 0" fill="none" stroke="#7d897f" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M73 58q1-10 8-16l-1-8M77 60l5-9M126 56q0-9-7-15M100 26q-4 7 1 13" fill="none" stroke="#93a69a" strokeWidth="1.5" strokeLinecap="round" />
        <path d="M54 118C66 100 78 104 84 118 92 128 108 128 116 118 122 104 134 100 146 118 144 132 132 138 122 134 108 144 92 144 78 134 68 138 56 132 54 118Z" fill="#23282e" filter={d.fine} /><path d="M58 119Q72 112 82 124 100 137 118 124 128 112 142 119" fill="none" stroke="#59626c" strokeOpacity=".7" strokeWidth="1.8" />
      </>
    ),
  }),
  hermit: d => ({
    robe: d.mix(12, '#6b4c33'), cloak: d.mix(8, '#4f3725'), skin: SKIN, light: '#4aa8ff', holds: 'blade', crop: '42 20 116 116',
    dress: <><path d="M86 114L76 219Q100 226 124 219L114 114Z" fill="#d9c8a4" filter={d.fine} /><path d="M88 114L108 172M112 114L92 172" stroke="#b7a37b" strokeWidth="4" /><Belt d={d} colour="#5b3b24" buckle="#bfc4c9" /></>,
    head: (
      <>
        <path d="M56 128C44 84 58 32 100 28 142 32 156 84 144 128Z" fill={d.mix(8, '#3b281a')} filter={d.big} /><ellipse cx="100" cy="84" rx="29" ry="27" fill={SKIN} filter={d.fine} /><Eyes d={d} y={84} ink="#3b5f80" />
        <g className="wiz-beard"><path d="M72 90C70 112 82 130 100 135 118 130 130 112 128 90 120 100 109 101 100 101S80 100 72 90Z" fill="#d3d0c8" filter={d.fine} /><path d="M84 110q2 10 8 16M100 112v18M116 110q-2 10-8 16" fill="none" stroke="#a29e94" strokeWidth="1.7" strokeLinecap="round" /></g>
        <Moustache d={d} colour="#e6e3db" /><Nose d={d} /><Brows colour="#d9d6ce" w={4} d="M80 76Q87 70 95 75M120 76Q113 70 105 75" />
        <path className="wiz-hat" d="M54 130C40 84 58 36 92 23 100 13 110 8 121 10 114 16 113 22 117 28 147 40 160 86 146 130 136 122 134 100 130 82 124 58 76 58 70 82 66 100 64 122 54 130Z" fill={d.mix(12, '#6b4c33')} filter={d.big} /><path d="M70 82C76 58 124 58 130 82M60 104C54 78 66 48 88 38M140 104C145 82 138 58 122 44" fill="none" stroke="#0000004d" strokeWidth="2.4" strokeLinecap="round" />
      </>
    ),
  }),
  sage: d => {
    const [green, deep, pale] = ['#9fb574', '#6f854a', '#c3d199'];
    const line = { fill: 'none', stroke: deep, strokeLinecap: 'round' as const };
    return {
      robe: d.mix(10, '#a4865c'), cloak: d.mix(8, '#6d5236'), skin: green, light: '#9bea7f', holds: 'cane', wood: '#7d5a3a', spell: 'stones', crop: '24 10 152 152', tall: 0.82,
      cut: { cloak: 'M68 108C46 126 38 172 34 214 48 224 62 220 74 224 92 229 112 228 128 223 142 225 156 222 167 213 162 172 154 126 132 108Z', robe: 'M76 110C62 134 56 178 55 214 70 222 84 218 100 224 116 218 132 222 146 214 144 178 138 134 124 110Z' },
      hands: [
        <g key="a"><circle r="7" fill={green} filter={d.fine} /><path d="M-6-4L6-5M-7 1L7 0M-5 6L6 5" stroke={green} strokeWidth="4.4" strokeLinecap="round" /><path d="M6-5h2M7 0h2M6 5h2" stroke="#ece6cf" strokeWidth="2.6" strokeLinecap="round" /><path d="M-5-1.5h10M-5 3.5h10" stroke={deep} strokeWidth="1" /></g>,
        <g key="b" strokeLinecap="round"><path d="M-4 2L-6 12M1 3L1 14M5 1L9 11" stroke={green} strokeWidth="4.6" /><circle r="7" fill={green} filter={d.fine} /><path d="M-6 13v1M1 15v1M9.5 12.5l.5 1" stroke="#ece6cf" strokeWidth="2.6" /></g>,
      ],
      dress: (
        <>
          <path d="M87 114L100 146 113 114Z" fill="#efe3c6" /><path d="M85 112C83 146 78 186 76 218Q86 221 97 222C102 190 104 160 104 146Z" fill={d.mix(12, '#c4a778')} filter={d.fine} /><path d="M115 112C120 146 124 186 126 218Q114 222 100 222C97 192 96 164 93 146Z" fill={d.mix(12, '#d2b688')} filter={d.fine} />
          <path d="M88 186Q86 204 85 218M113 184Q115 204 116 218M103 190Q104 206 104 220" fill="none" stroke="#7a6140" strokeOpacity=".6" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M66 169Q100 181 137 168" fill="none" stroke="#5a4129" strokeWidth="6" strokeLinecap="round" /><path d="M66 169Q100 181 137 168" fill="none" stroke="#a9875a" strokeWidth="1.8" strokeDasharray="4 4" /><path d="M112 176l3 22M117 175l8 19" stroke="#5a4129" strokeWidth="4" strokeLinecap="round" />
        </>
      ),
      head: (
        <>
          <path d="M64 114Q100 96 136 114L143 128Q122 148 100 148T57 128Z" fill={d.mix(8, '#5d4530')} filter={d.fine} /><path d="M66 124Q82 140 100 140T134 124" fill="none" stroke="#3d2c1d" strokeWidth="2" strokeLinecap="round" />
          <g className="wiz-hat">
            <path d="M72 74C58 56 32 48 2 58 8 63 9 68 16 72 20 82 30 87 40 90 52 97 64 98 76 96ZM128 74C142 56 168 48 198 58 192 63 191 68 184 72 180 82 170 87 160 90 148 97 136 98 124 96Z" fill={green} filter={d.big} />
            <path d="M68 80C54 66 36 60 16 62 26 68 28 76 38 80 48 88 60 90 70 91ZM132 80C146 66 164 60 184 62 174 68 172 76 162 80 152 88 140 90 130 91Z" fill="#c98f78" opacity=".55" /><path d="M64 82C52 72 40 67 27 65M136 82C148 72 160 67 173 65" {...line} strokeWidth="2" /><path d="M58 88q-6-3-10-8M142 88q6-3 10-8" {...line} strokeWidth="1.6" />
          </g>
          <path d="M66 62q-12-6-14-17M69 56q-9-8-7-20M74 49q-6-9-1-18M134 62q12-6 14-17M131 56q9-8 7-20M126 49q6-9 1-18M88 41q-2-8 2-14M111 41q3-7 0-14" fill="none" stroke="#efeee4" strokeWidth="1.9" strokeLinecap="round" />
          <path d="M62 76C60 52 78 37 100 37S140 52 138 76C140 90 133 99 126 105 119 116 110 121 100 121S81 116 74 105C67 99 60 90 62 76Z" fill={green} filter={d.big} />
          <path d="M76 58Q88 51 98 56M102 56Q112 51 124 58M79 51Q89 45 100 48 111 45 121 51M85 45Q100 40 115 45" {...line} strokeWidth="1.9" /><path d="M96 64q3 5 1 10M104 64q-3 5-1 10" {...line} strokeWidth="1.9" />
          <ellipse cx="84" cy="80" rx="12" ry="9.5" fill={deep} opacity=".4" /><ellipse cx="116" cy="80" rx="12" ry="9.5" fill={deep} opacity=".4" />
          {d.mood === 'asleep' || d.mood === 'blocked' || d.mood === 'done' ? <path d={`M74 81q10 ${d.mood === 'done' ? -8 : 6} 20 0M106 81q10 ${d.mood === 'done' ? -8 : 6} 20 0`} fill="none" stroke="#33401c" strokeWidth="2.8" strokeLinecap="round" /> : (
            <g className="fig-look"><g className="fig-eyes">{[84, 116].map(x => <g key={x}><ellipse cx={x} cy="80.5" rx="8" ry="7.5" fill="#f3efdc" /><circle cx={x} cy="81" r="5.8" fill="#8a6a2c" /><circle cx={x} cy="81" r="3.3" fill="#1d1712" /><circle cx={x + 2} cy="78.7" r="1.5" fill="#fff" /></g>)}</g></g>
          )}
          <path className="wiz-brows" d="M72 79Q80 66 96 77 86 73 72 79ZM128 79Q120 66 104 77 114 73 128 79Z" fill={pale} stroke={deep} strokeWidth="1.5" strokeLinejoin="round" filter={d.fine} />
          <path d="M75 89q9 7 19 1M125 89q-9 7-19 1M78 94q8 5 14 1M122 94q-8 5-14 1M67 82l-5-3M67 86l-5 1M133 82l5-3M133 86l5 1" {...line} strokeWidth="1.6" />
          <path d="M92 95Q95 88 100 88T108 95Q107 100 100 99.5T92 95Z" fill={pale} filter={d.fine} /><path d="M96 97.5h.1M104 97.5h.1" stroke="#4f6130" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M83 106Q92 111 100 109T117 105" fill="none" stroke="#475729" strokeWidth="2.6" strokeLinecap="round" /><path d="M82 98q-5 5-2 11M118 98q5 5 2 11M93 114q7 3 14 0" {...line} strokeWidth="1.7" />
        </>
      ),
    };
  },
  warden: d => ({
    robe: '#23262b', cloak: '#121417', skin: '#2b2f35', light: '#ff4d46', holds: 'blade', crop: '40 16 120 120',
    dress: <><path d="M74 118Q100 132 126 118L132 164Q100 176 68 164Z" fill="#33383f" filter={d.fine} /><rect x="86" y="138" width="28" height="20" rx="4" fill="#15181b" /><path d="M91 145h6" stroke="#ff4d46" strokeWidth="4" strokeLinecap="round" /><path d="M103 145h6M91 152h18" stroke={d.base} strokeWidth="3.4" strokeLinecap="round" /><Belt d={d} colour="#15181b" buckle="#8b929b" /></>,
    head: (
      <g className="wiz-hat">
        <path d="M66 82C62 46 78 26 100 26S138 46 134 82L150 122C132 134 68 134 50 122Z" fill="#24282e" filter={d.big} /><path d="M100 24C94 40 94 58 97 74H103C106 58 106 40 100 24Z" fill="#3d444d" /><path d="M72 78Q100 66 128 78L122 96Q100 86 78 96Z" fill="#0d0f11" />
        <g className="fig-look"><path className="fig-eyes" d={d.mood === 'asleep' || d.mood === 'blocked' ? '' : 'M79 83Q100 74 121 83L118 89Q100 81 82 89Z'} fill="#ff4d46" /></g>
        <path d="M86 102L114 102 120 120Q100 126 80 120Z" fill="#343a42" filter={d.fine} /><path d="M92 106l-3 13M100 106v15M108 106l3 13" stroke="#0d0f11" strokeWidth="3" strokeLinecap="round" />
      </g>
    ),
  }),
  droid: d => ({
    robe: '#e9ecef', cloak: '#e9ecef', skin: '#e9ecef', light: d.mix(60, '#46b4ff'), holds: 'nothing', spell: 'fizz', crop: '46 30 108 108', tall: 0.86,
    head: (
      <g>
        <path d="M60 116C58 80 74 56 100 56S142 80 140 116Q100 130 60 116Z" fill="#e9ecef" filter={d.big} /><path d="M61 104Q100 118 139 104L140 114Q100 128 60 114Z" fill={d.mix(85, '#3f6ea8')} /><path d="M76 72q10-10 24-11" fill="none" stroke={d.mix(85, '#3f6ea8')} strokeWidth="7" strokeLinecap="round" />
        <path d="M124 64V38" stroke="#7f8a94" strokeWidth="3" strokeLinecap="round" /><circle className="wiz-orb" cx="124" cy="35" r="5" fill={d.mix(60, '#46b4ff')} />
        <g className="fig-look"><circle cx="100" cy="88" r="14" fill="#2b333b" filter={d.fine} /><g className="fig-eyes"><circle cx="100" cy="88" r="7.5" fill={d.mood === 'asleep' || d.mood === 'blocked' ? '#4a5560' : d.mix(50, '#46b4ff')} /><circle cx="103" cy="85" r="2.2" fill="#fff" /></g></g><circle cx="123" cy="92" r="4.5" fill="#c94b40" />
      </g>
    ),
  }),
};

/** What flies out of the hand's end when a spell goes off, around the point 0, 0. */
function Spell({ of }: { of: NonNullable<Person['spell']> }) {
  const around = (n: number, far: number, draw: (i: number) => ReactNode, name: string, from = 0, to = 360) => Array.from({ length: n }, (_, i) => {
    const turn = ((from + ((to - from) * i) / (to - from === 360 ? n : Math.max(1, n - 1))) * Math.PI) / 180, r = far + (i % 3) * 13;
    return <g key={i} className={name} style={{ '--x': `${Math.round(Math.cos(turn) * r)}px`, '--y': `${Math.round(Math.sin(turn) * r)}px`, '--wait': `${(i % 4) * 0.05}s` } as CSSProperties}>{draw(i)}</g>;
  });
  const light = 'var(--light)';
  const sparks = (n = 10) => around(n, 44, i => <path d={STAR} fill={i % 3 ? light : '#ffd27a'} />, 'wiz-spark');
  return (
    <g fill="none" stroke="none">
      {of === 'runes' && <g className="wiz-runes" stroke={light} strokeWidth="2"><circle r="33" strokeDasharray="26 5 3 5" /><circle r="25" strokeWidth="1.3" strokeDasharray="2 6" /><circle r="17" strokeWidth="1.3" strokeDasharray="18 4" />{[0, 120, 240].map(t => <g key={t} transform={`rotate(${t})`}><circle cy="-33" r="4.5" fill={light} stroke="none" /><path d="M-5-27 0-20 5-27M0-20V-14" strokeWidth="1.5" /></g>)}</g>}
      {of === 'shield' && <g className="wiz-runes" stroke={light}><circle r="44" strokeWidth="3" /><circle r="44" fill={light} fillOpacity=".14" /><path d="M-38-22 38-22M-38 22 38 22M-22-38V38M22-38V38" strokeWidth="1.2" strokeOpacity=".7" /></g>}
      {of === 'stars' && <g className="wiz-runes" stroke={light} strokeWidth="2.6" strokeLinecap="round"><path d="M0 0C10-10 24 2 14 16S-22 24-26 2-6-38 20-32 48 6 34 32" />{[[14, 16], [-26, 2], [20, -32], [34, 32], [-12, 22]].map(([x, y]) => <path key={x} d={STAR} transform={`translate(${x} ${y})`} fill={light} stroke="none" />)}</g>}
      {of === 'comets' && [-52, -18, 18].map((t, i) => <g key={t} transform={`rotate(${t})`}><g className="wiz-spark" style={{ '--x': '0px', '--y': '-92px', '--wait': `${i * 0.12}s` } as CSSProperties}><path d="M0-14C5-10 5-4 0 34-5-4-5-10 0-14Z" fill={light} /><circle cy="-8" r="4" fill="#fff" /></g></g>)}
      {of === 'pages' && around(5, 40, i => <g transform={`rotate(${i * 31 - 60})`}><rect x="-8" y="-10" width="16" height="20" rx="2" fill="#fbf4df" stroke="#c9b78a" /><path d="M-4-5h8M-4-1h8M-4 3h5" stroke="#a8946a" strokeWidth="1.4" /></g>, 'wiz-float', 170, 370)}
      {of === 'stones' && around(4, 46, i => <path d="M-9 3C-10-5-3-9 4-8 11-6 11 3 7 7 0 10-8 9-9 3Z" transform={`scale(${1 - i * 0.12})`} fill="#8c8a84" stroke="#66645f" />, 'wiz-float', 180, 360)}
      {of === 'bolts' && [-150, -95, -35].map(t => <path key={t} className="wiz-bolt" d="M0 0L18-9 15 5 40-8 35 8 72-6" transform={`rotate(${t})`} stroke={light} strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />)}
      <circle className="wiz-wave" r="12" stroke={light} strokeWidth="3" /><circle className="wiz-wave" r="12" stroke={light} strokeWidth="2" />
      {sparks(of === 'fizz' ? 14 : of === 'comets' || of === 'pages' ? 5 : 8)}
    </g>
  );
}

/** What somebody can do, and how long it takes. Who holds a blade fences and casts no spells. */
const ACTS = { working: 3000, done: 1700, thinking: 4000, waiting: 2600, swing: 2600, spin: 2000, guard: 2800, wave: 2400, bow: 2200, hop: 1500 };
export type Act = keyof typeof ACTS;
const MOVES: Record<'spells' | 'blade', { idle: Act[]; working: Act[] }> = {
  spells: { idle: ['working', 'done', 'thinking', 'waiting', 'wave', 'bow', 'hop'], working: ['working', 'thinking'] },
  blade: { idle: ['swing', 'spin', 'guard', 'thinking', 'wave', 'bow', 'hop'], working: ['swing', 'spin', 'guard'] },
};
/** One act after another out of `of`, picked by chance and never the same twice in a row; at rest, some seconds pass in between. */
function useAct(of: Act[] | undefined, rests: boolean) {
  const [act, setAct] = useState<Act>();
  useEffect(() => {
    if (!of || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let last: Act | undefined;
    let timer: ReturnType<typeof setTimeout>;
    const next = () => {
      timer = setTimeout(() => {
        const others = of.filter(a => a !== last);
        last = others[Math.floor(Math.random() * others.length)];
        setAct(last);
        timer = setTimeout(() => (rests && setAct(undefined), next()), ACTS[last]);
      }, rests ? 1500 + Math.random() * 5000 : 0);
    };
    next();
    return () => (clearTimeout(timer), setAct(undefined));
  }, [of, rests]);
  return of && act;
}

const TIP = { staff: [45, 17], wand: [21, 103], blade: [38, 44], cane: [38, 128], nothing: [124, 35] } as const;

export function Companion({ mood = 'idle', size = 28, still, look, className }: { mood?: Mood; size?: number; still?: boolean; look: Look; className?: string }) {
  const id = useId().replace(/\W/g, '');
  const base = COLOURS[look.colour];
  const small = size < 52; // only the head: the rest could not be seen
  const fences = look.who === 'hermit' || look.who === 'warden';
  const moves = MOVES[fences ? 'blade' : 'spells'];
  const act = useAct(still || small ? undefined : mood === 'idle' ? moves.idle : mood === 'working' ? moves.working : undefined, mood === 'idle') ?? (fences && mood === 'working' ? 'swing' : mood);
  const [big, fine] = small ? [] : [`url(#${id}b)`, `url(#${id}s)`];
  const p = CAST[look.who]({ base, mood: act, mix: (much, other) => `color-mix(in oklab, ${base} ${much}%, ${other})`, big, fine });
  const [x, y] = TIP[p.holds];
  const [cx, cy, w] = p.crop.split(' ').map(Number);
  const droid = p.holds === 'nothing';
  const magic = p.spell && (
    <>
      <circle className="wiz-glow" cx={x} cy={y} r={p.holds === 'staff' ? 30 : 22} fill={`url(#${id}l)`} />
      <g className="wiz-spell" transform={`translate(${x} ${y})`}><Spell of={p.spell} /></g>
    </>
  );
  return (
    <svg viewBox={small ? p.crop : '-18 -4 240 240'} width={size} height={size} aria-hidden data-mood={act} data-still={still || undefined} data-small={small || undefined}
      className={cn('figure wiz shrink-0', small ? 'overflow-hidden' : 'overflow-visible', className)} style={{ '--light': p.light } as CSSProperties}>
      <defs>
        {!small && <><Clay id={`${id}b`} deep="#17131f" soft={7} room={0.18} much={0.55} /><Clay id={`${id}s`} deep="#241a1a" soft={3} room={0.4} much={0.45} /></>}
        <radialGradient id={`${id}l`}><stop offset="0" stopColor="#fff" /><stop offset=".28" stopColor={p.light} stopOpacity=".85" /><stop offset="1" stopColor={p.light} stopOpacity="0" /></radialGradient>
        {small && <clipPath id={`${id}c`}><rect x={cx} y={cy} width={w} height={w} rx={w * 0.26} /></clipPath>}
      </defs>
      {!small && <ellipse className="fig-shade" cx="100" cy="230" rx={56 * (p.tall ?? 1)} ry="5.5" />}
      <g transform={!small && p.tall ? `translate(${100 * (1 - p.tall)} ${230 * (1 - p.tall)}) scale(${p.tall})` : undefined}>
        <g className="wiz-all" clipPath={small ? `url(#${id}c)` : undefined}>
          {small ? <path d="M58 150C60 126 74 112 100 112S140 126 142 150Z" fill={p.robe} /> : droid ? (
            <g className="wiz-ball"><circle cx="100" cy="174" r="55" fill={p.robe} filter={big} /><g fill="none" stroke="#b9c0c7" strokeWidth="2"><path d="M60 140Q100 160 140 140M52 196Q100 214 148 196" /></g><circle cx="100" cy="178" r="24" fill="none" stroke={base} strokeWidth="9" filter={fine} /><circle cx="100" cy="178" r="8" fill="#7f8a94" /><path d="M56 160l12 6M144 160l-12 6" stroke={base} strokeWidth="8" strokeLinecap="round" /></g>
          ) : (
            <>
              {look.who !== 'shadow' && <path d="M72 226c-1-9 5-14 13-14s14 5 13 14c0 3-26 3-26 0zM102 226c-1-9 5-14 13-14s16 5 16 14c0 3-29 3-29 0z" fill="#3f3029" filter={fine} />}
              <path className="wiz-cloak" d={p.cut?.cloak ?? 'M70 110C50 124 42 168 36 216 58 226 142 226 164 216 158 168 150 124 130 110Z'} fill={p.cloak} filter={big} /><path d={p.cut?.robe ?? 'M76 110C62 132 57 178 54 217Q100 229 146 217C143 178 138 132 124 110Z'} fill={p.robe} filter={big} />
              {!p.cut && <path d="M80 182Q75 202 73 220M121 182Q126 202 128 220M90 183Q88 206 87 222M111 183Q113 206 114 222" fill="none" stroke="#0003" strokeWidth="2" strokeLinecap="round" />}
              {p.dress}
              <g className="wiz-other">{p.hands ? <g transform="translate(149 172)">{p.hands[1]}</g> : <circle cx="149" cy="172" r="7.5" fill={p.skin} filter={fine} />}<path d="M118 114C134 114 146 130 155 160 157 167 151 173 141 173 131 160 121 142 116 128Z" fill={p.robe} filter={big} />{p.other}</g>
            </>
          )}
          <g className="wiz-head">{p.head}</g>
          {!small && (droid ? magic : (
            <>
            {/* the light a blade leaves behind: the same blade, a little later each time */}
            {p.holds === 'blade' && [1, 2, 3, 4, 5].map(n => (
              <g key={n} className="wiz-arm wiz-trail" style={{ '--late': `${n * 0.028}s`, opacity: 0.42 - n * 0.06 } as CSSProperties}>
                <g className="wiz-staff"><path className="wiz-blade" d="M38 128V46" stroke={p.light} strokeWidth="9" strokeLinecap="round" /></g>
              </g>
            ))}
            <g className="wiz-arm">
              <g className="wiz-staff">
                {p.holds === 'staff' && <g filter={fine} fill="none" stroke="#80593b" strokeLinecap="round"><path d="M37 229C40 190 35 160 39 126 42 98 36 74 41 50" strokeWidth="6.5" /><path d="M41 52C40 38 29 32 30 18 31 6 45-1 55 6 62 12 60 23 53 27" strokeWidth="5.5" /><path d="M41 54C45 44 54 40 55 27" strokeWidth="4.5" /><path d="M39 118q6-5 8-11M37 178q-5-4-6-9" strokeWidth="3.5" /></g>}
                {p.holds === 'wand' && <g filter={fine} strokeLinecap="round"><path d="M42 163L22 106" stroke={p.wood} strokeWidth="4.6" /><path d="M43 166L37 149" stroke={p.wood} strokeWidth="8" /></g>}
                {p.holds === 'cane' && <path d="M38 229V140q0-9 8-9" fill="none" stroke={p.wood} strokeWidth="6.5" strokeLinecap="round" filter={fine} />}
                {p.holds === 'blade' && <g className="wiz-blade" strokeLinecap="round"><path className="wiz-shine" d="M38 136V44" stroke={p.light} strokeOpacity=".3" strokeWidth="17" /><path d="M38 136V44" stroke={p.light} strokeWidth="8" /><path d="M38 136V45" stroke="#fff" strokeWidth="3.6" /></g>}
                {p.holds === 'blade' && <rect x="34" y="136" width="8" height="34" rx="4" fill="#8d959d" filter={fine} />}
                {magic}
                {p.holds === 'staff' && <circle className="wiz-orb" cx={x} cy={y} r="6.5" fill="#fff" stroke={p.light} strokeWidth="2.5" />}
              </g>
              <path d="M82 112C66 114 52 130 36 146 31 153 38 168 50 172 64 166 80 150 87 134Z" fill={p.robe} filter={big} /><path d="M36 146C31 153 38 168 50 172 47 163 42 153 36 146Z" fill="#0005" />
              {p.hands ? <g transform="translate(38 152)">{p.hands[0]}</g> : <circle cx="38.5" cy="152" r="8" fill={p.skin} filter={fine} />}
            </g>
            </>
          ))}
        </g>
      </g>
      {mood === 'waiting' && (small ? <circle className="fig-asks" cx={cx + w * 0.88} cy={cy + w * 0.14} r={w * 0.09} /> : <circle className="fig-asks" cx="190" cy="22" r="14" />)}
    </svg>
  );
}
