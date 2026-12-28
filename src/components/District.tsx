import { CHAPTERS } from '../game/tour';
import type { Career } from '../game/career';

// Street silhouettes in three planes, one palette for each district.
const skies = [
  ['#413170', '#f17265', '#ffb94b', '#ffe197'],
  ['#1a205c', '#7848da', '#ea62ae', '#6fffff'],
  ['#081334', '#353d95', '#588cbd', '#9eeefb'],
  ['#150f2f', '#8a254a', '#e76639', '#efbf75'],
  ['#131856', '#4f49b6', '#9e86ff', '#f4f5ff'],
];

export function District({ c }: { c: Career }) {
  const i = c.chapter;
  const [sky, cloud, haze, light] = skies[i];
  const skyline = (layer: number, step: number, color: string) =>
    Array.from({ length: Math.ceil(540 / step) }, (_, n) => {
      const r = (n * 47 + i * 73 + layer * 31) % 97;
      const h = 10 + Math.floor(r * 0.47) + layer * 12;
      const x = n * step;
      return (
        <g key={n} transform={'translate(' + x + ' ' + (129 - h) + ')'}>
          <path fill={color} d={'M0 0h' + (step - 2) + 'v' + h + 'H0z M3 0v-5h6V0z'} />
          {n % 3 === 0 && <path stroke={color} d="M7 0v-13 M4 -10h6" />}
          <path
            fill={n % 4 ? light : haze}
            opacity={layer ? 0.78 : 0.5}
            d={'M2 ' + ((r % 12) + 5) + 'h' + Math.max(2, step - 9) + 'v2H2z M2 3h3v2H2z M7 3h2v2H7z'}
          />
        </g>
      );
    });

  return (
    <section className="cv-district">
      <svg
        viewBox="0 0 540 144"
        preserveAspectRatio="xMaxYMid slice"
        aria-hidden="true"
        shapeRendering="crispEdges"
      >
        <defs>
          <linearGradient id="sky" x2="0%" y2="100%">
            <stop stopColor={sky} />
            <stop offset=".46" stopColor={cloud} />
            <stop offset=".8" stopColor={haze} />
          </linearGradient>
          <pattern id="fence" width="8" height="8" patternUnits="userSpaceOnUse">
            <path d="M0 0l8 8m0-8L0 8" stroke="#0c1229" strokeWidth=".7" opacity=".65" />
          </pattern>
        </defs>
        <rect width="540" height="144" fill="url(#sky)" />
        <circle cx="420" cy="71" r="54" fill={light} opacity=".1" />
        <circle cx="420" cy="71" r="43" fill={light} />
        <path d="M353 66h122m-110 5h119m-121 7h110m-115 8h125" stroke={haze} strokeWidth="2" />
        <path
          fill={light}
          opacity=".5"
          d="M335 21h15v-3h9v3h18v2h-42zM454 38h30v-4h15v4h14v2h-59zM291 40h44v2h-44z"
        />
        {skyline(1, 12, '#50315e')}
        <g opacity=".95">{skyline(0, 21, '#222043')}</g>
        {i === 2 && (
          <path
            d="M310 109L364 47l42 34M364 47v63m-33-25V55l40 1"
            fill="none"
            stroke="#15142e"
            strokeWidth="4"
          />
        )}
        <path
          d="M0 74H540 M286 74v60m55-60v60m55-60v60m55-60v60m55-60v60"
          stroke="#0c1229"
          strokeWidth="2"
        />
        <rect x="0" y="74" width="540" height="60" fill="url(#fence)" />
        <path d="M0 130H540v14H0zM511 130h-5V54h-21v-5h26zM485 62h-5V35h5z" fill="#0b1126" />
        <path d="M477 59h-18m28 0h-9" stroke="#ff7440" strokeWidth="3" />
        <path d="M461 61l4 10h8l4-10m-12 0l4 10 4-10" fill="none" stroke="#ffe6b5" />
        <path d="M337 27l3 2 3-3m-25 6l3 2 3-3m116-11l3 2 3-3" stroke="#15132d" fill="none" />
        <path
          d="M302 65Q410 6 540 28M261 60Q432 11 540 19"
          stroke="#17112b"
          fill="none"
          opacity=".75"
        />
      </svg>
      <div className="cv-district-body">
        <div className="cv-district-meta">
          <span className="cv-label">DISTRICT 0{i + 1} / 05</span>
          <span className="cv-stage-dots" aria-label={`本區進度 ${c.beaten.length} / 4`}>
            {[0, 1, 2, 3].map((step) => {
              const done = step < c.beaten.length || (step === 3 && c.champion);
              const current = step === c.beaten.length && !c.champion;
              return (
                <span
                  key={step}
                  className={`cv-sdot ${done ? 'done' : current ? 'now' : ''} ${step === 3 ? 'boss' : ''}`}
                >
                  {step === 3 ? '👑 霸主' : `第${step + 1}戰`}
                </span>
              );
            })}
          </span>
        </div>
        <h1>{CHAPTERS[i].name}</h1>
        <p>{CHAPTERS[i].description}</p>
      </div>
      <ol aria-label="五大街區進度">
        {CHAPTERS.map((ch, n) => {
          const state = n < i || c.champion ? 'past' : n === i ? 'here' : 'locked';
          return (
            <li key={ch.name} className={state}>
              <span className="cv-step-badge">
                {state === 'past' ? '✓' : state === 'here' ? '▶' : '🔒'}
              </span>
              <span>{ch.name}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
