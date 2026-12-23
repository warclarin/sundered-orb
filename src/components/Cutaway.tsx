/** A slice through Undernought, the region that is mostly a hole. */
const PARTS = [
  ["a", "The Lip", "Market stalls, bolted down"],
  ["b", "Lamp Row", "One lamp for every worker below"],
  ["c", "The Quiet Works", "Where the Engineer is said to sleep"],
  ["d", "The other lights", "Climbing. Nobody has asked why"],
] as const;

export default function Cutaway() {
  const ink = "#101124";
  return (
    <figure className="cutaway">
      <svg viewBox="0 0 300 250" role="img" aria-label="Cross-section of the Undernought shaft, with four labelled parts">
        <rect width="300" height="250" fill="#7fb0c9" />
        <path d="M0 52 L46 44 L104 50 L122 46 L122 250 L0 250Z" fill="#b98a5a" stroke={ink} strokeWidth="4" />
        <path d="M178 47 L212 52 L258 42 L300 50 L300 250 L178 250Z" fill="#b98a5a" stroke={ink} strokeWidth="4" />
        <path d="M0 96 L60 88 L122 98 V152 L58 142 L0 150Z M178 99 L240 90 L300 98 V148 L236 142 L178 153Z" fill="#7d5470" stroke={ink} strokeWidth="3" />
        <path d="M0 150 L58 142 L122 152 V250 H0Z M178 153 L236 142 L300 148 V250 H178Z" fill="#33406f" stroke={ink} strokeWidth="3" />
        <path d="M122 46 L178 47 V250 H122Z" fill="#0d1230" stroke={ink} strokeWidth="4" />
        <path d="M14 66 l22 -4 M50 72 l26 2 M196 70 l26 -4 M250 66 l28 4 M20 118 l30 -4 M66 122 l34 5 M200 124 l28 -5 M252 118 l30 3 M16 184 l34 -3 M20 222 l50 4 M262 176 l26 2 M196 232 l60 -4" stroke={ink} strokeWidth="2.5" fill="none" />
        <path d="M94 49 V30 H116 V46 M184 47 V28 H208 V51" fill="#ffd640" stroke={ink} strokeWidth="3.5" />
        <path d="M112 34 H190 M150 34 V206" stroke="#d8b07a" strokeWidth="3" />
        <path d="M140 200 h20 v16 h-20z" fill="#d9694a" stroke={ink} strokeWidth="3" />
        {[70, 92, 114, 136, 158].map((y) => (
          <g key={y} fill="#ffd640" stroke={ink} strokeWidth="2">
            <circle cx="129" cy={y} r="4.5" />
            <circle cx="171" cy={y + 9} r="4.5" />
          </g>
        ))}
        <path d="M178 172 H252 V214 H178" fill="#1c2450" stroke={ink} strokeWidth="4" />
        <path d="M194 214 v-20 h16 v20 M218 214 v-30 h20 v30" fill="#4c7bb0" stroke={ink} strokeWidth="3" />
        {[[136, 242], [146, 232], [158, 240], [167, 229]].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="3.6" fill="#8ff0d8" />
        ))}
        {[["a", 76, 24], ["b", 100, 116], ["c", 270, 196], ["d", 98, 234]].map(([t, x, y]) => (
          <g key={t}>
            <circle cx={x} cy={y} r="11" fill="#f3f8f7" stroke={ink} strokeWidth="3" />
            <text x={x} y={Number(y) + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill={ink}>{t}</text>
          </g>
        ))}
      </svg>
      <figcaption>
        <ol>
          {PARTS.map(([key, name, note]) => (
            <li key={key}>
              <span aria-hidden="true">{key}</span>
              <span><strong>{name}</strong><br />{note}</span>
            </li>
          ))}
        </ol>
      </figcaption>
    </figure>
  );
}
