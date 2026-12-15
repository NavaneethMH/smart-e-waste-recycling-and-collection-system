/* Printed-circuit backdrop in two layers. The aluminium layer sits further back
   and drifts slower than the copper one. Copper traces light up as the reader
   scrolls: the parent sets --story (0 to 1) and the CSS does the rest. */

const BACK_TRACES = [
  "M0 120 H220 L270 170 V420 L320 470 H620",
  "M0 320 H140 L190 370 V700 L240 750 H560",
  "M1440 90 H1180 L1130 140 V360 L1080 410 H860",
  "M1440 560 H1260 L1210 610 V860 L1160 910 H820",
  "M0 900 H300 L350 850 H700 L750 900 H1440",
];

const FRONT_TRACES = [
  { d: "M0 220 H180 L230 270 V560 L290 620 H520", from: 0 },
  { d: "M1440 200 H1240 L1190 250 V500 L1130 560 H940", from: 0.18 },
  { d: "M0 640 H110 L160 690 V980", from: 0.36 },
  { d: "M1440 720 H1320 L1270 770 V1000", from: 0.54 },
];

const PADS = [
  [620, 470], [560, 750], [860, 410], [820, 910], [520, 620], [940, 560],
];

export default function CircuitBackdrop() {
  return (
    <div className="circuit" aria-hidden="true">
      <svg className="circuit-layer circuit-back" viewBox="0 0 1440 1000" preserveAspectRatio="xMidYMid slice">
        {BACK_TRACES.map((d) => <path key={d} d={d} />)}
        {PADS.map(([cx, cy]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r="6" />)}
        <rect x="770" y="385" width="90" height="50" rx="3" />
      </svg>
      <svg className="circuit-layer circuit-front" viewBox="0 0 1440 1000" preserveAspectRatio="xMidYMid slice">
        {FRONT_TRACES.map(({ d, from }) => (
          <path key={d} d={d} pathLength="1" style={{ "--from": from }} />
        ))}
      </svg>
    </div>
  );
}
