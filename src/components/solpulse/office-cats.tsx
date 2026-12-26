import type { ReactNode } from "react";
import type { Key } from "./office-round";

// The cats keep their own colours in both themes; the rest of the page follows the app's tokens.
const LOOKS = {
  scout: {
    fur: "#f4a259",
    belly: "#ffe3c2",
    marks:
      "M-12-47q4 9 2 17M0-49v18M12-47q-4 9-2 17M-50-2h13M-49 8h11M50-2h-13M49 8h-11M-48 42q9 2 14 0M-49 56q9 3 14 1M48 42q-9 2-14 0M49 56q-9 3-14 1",
    ink: "#d9782f",
    hat: (
      <>
        <path d="M-34-42q34-34 68 0z" fill="#3f7d6a" />
        <rect x="-2" y="-44" width="52" height="8" rx="4" fill="#2f5f50" />
      </>
    ),
  },
  analyst: {
    fur: "#9aa5c4",
    belly: "#e4e8f5",
    marks: "M-50 0h12M50 0h-12M-7-47q3 7 1 12M7-47q-3 7-1 12",
    ink: "#7683a8",
    hat: (
      <g fill="none" stroke="#2a2340" strokeWidth="4">
        <circle cx="-16" cy="-6" r="13" />
        <circle cx="16" cy="-6" r="13" />
        <path d="M-3-8q3-4 6 0" />
      </g>
    ),
  },
  clerk: {
    fur: "#f7ead7",
    belly: "#fffaf0",
    marks: "M-49 46q8 14 20 8M49 40q-10 2-15 12",
    ink: "#e0b184",
    hat: (
      <>
        <path d="M-40-30h80l-10-12h-60z" fill="#3f9c78" />
        <circle cx="24" cy="-40" r="11" fill="#d9885a" />
      </>
    ),
  },
  judge: {
    fur: "#4a4460",
    belly: "#c9c3dc",
    marks: "M-49 4h11M49 4h-11M-6-47q3 6 1 10M6-47q-3 6-1 10",
    ink: "#332e47",
    hat: <path d="M-14 36l14 8 14-8v18l-14-8-14 8z" fill="#ff7b6b" />,
  },
};

/** The thing each cat carries, drawn over its belly. */
const HELD: Record<Key, ReactNode> = {
  scout: (
    <g transform="rotate(-6 0 58)">
      <rect x="-19" y="40" width="38" height="44" rx="4" fill="#8a5a44" />
      <rect x="-15" y="46" width="30" height="34" rx="2" fill="#fffdf6" />
      <rect x="-8" y="36" width="16" height="8" rx="3" fill="#a5b0bd" />
      <path d="M-10 54h20M-10 61h15M-10 68h18" stroke="#8f9ab3" strokeWidth="2.4" />
    </g>
  ),
  analyst: (
    <g transform="rotate(28 14 62)">
      <rect x="11" y="66" width="7" height="24" rx="3" fill="#8a5a44" />
      <circle
        cx="14"
        cy="54"
        r="15"
        fill="#c8ecff"
        fillOpacity=".75"
        stroke="#d9a050"
        strokeWidth="5"
      />
      <path d="M6 50q3-7 10-7" stroke="#fff" strokeWidth="3" fill="none" strokeLinecap="round" />
    </g>
  ),
  clerk: (
    <g>
      <path d="M-26 38h52l4 46q-30 12-60 0z" fill="#3f9c78" />
      <path d="M-13 58h26v17h-26z" fill="#2f7d5f" />
      <circle cy="50" r="5" fill="#ffd34d" />
      <path d="M-6 58v-9M2 58v-12" stroke="#ffe9a8" strokeWidth="3" strokeLinecap="round" />
    </g>
  ),
  judge: (
    <g transform="rotate(-24 0 62)">
      <rect x="-3" y="52" width="6" height="34" rx="3" fill="#c58b63" />
      <rect x="-17" y="40" width="34" height="17" rx="4" fill="#8a5a44" />
      <path d="M-11 40v17M11 40v17" stroke="#ffd34d" strokeWidth="4" />
    </g>
  ),
};

export function Cat({ who }: { who: Key }) {
  const { fur, belly, hat, marks, ink } = LOOKS[who];
  return (
    // The tail swings out past the box.
    <svg className="cat block w-full overflow-visible" viewBox="-85 -84 170 192" aria-hidden="true">
      <path
        className="tail"
        d="M40 62q56-4 40-58"
        fill="none"
        stroke={fur}
        strokeWidth="17"
        strokeLinecap="round"
      />
      <ellipse className="foot l" cx="-24" cy="96" rx="17" ry="10" fill={fur} />
      <ellipse className="foot r" cx="24" cy="96" rx="17" ry="10" fill={fur} />
      <ellipse cy="54" rx="50" ry="46" fill={fur} />
      <ellipse cy="62" rx="28" ry="30" fill={belly} />
      <path d="M-46 72q46 34 92 0-8 28-46 28t-46-28z" fill="#1b1430" opacity=".12" />
      <path d={marks} stroke={ink} strokeWidth="4" strokeLinecap="round" fill="none" />
      {HELD[who]}
      <g className="head">
        <path d="M-46-14l-4-48 34 22zM46-14l4-48-34 22z" fill={fur} />
        <path d="M-41-28l-3-22 16 11zM41-28l3-22-16 11z" fill="#f2a0a8" />
        <ellipse cy="-6" rx="52" ry="42" fill={fur} />
        <path d="M-46 10q46 44 92 0-10 26-46 26T-46 10z" fill="#1b1430" opacity=".1" />
        <ellipse cy="10" rx="24" ry="17" fill={belly} />
        <g className="eyes-open">
          <ellipse cx="-16" cy="-6" rx="6" ry="8" fill="#1b1430" />
          <ellipse cx="16" cy="-6" rx="6" ry="8" fill="#1b1430" />
          <circle cx="-14" cy="-9" r="2.4" fill="#fff" />
          <circle cx="18" cy="-9" r="2.4" fill="#fff" />
        </g>
        <g
          className="eyes-shut"
          fill="none"
          stroke="#1b1430"
          strokeWidth="3.5"
          strokeLinecap="round"
        >
          <path d="M-23-6q7 6 14 0M9-6q7 6 14 0" />
        </g>
        <path d="M-4 5h8l-4 5z" fill="#d9637a" />
        <path
          d="M0 10q-5 8-11 3M0 10q5 8 11 3"
          fill="none"
          stroke="#1b1430"
          strokeWidth="2.4"
          strokeLinecap="round"
        />

        <path
          d="M-28 10l-30-5M-28 15l-29 5M28 10l30-5M28 15l29 5"
          stroke="#fff"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity=".75"
        />
        <circle cx="-32" cy="8" r="7" fill="#f2a0a8" opacity=".6" />
        <circle cx="32" cy="8" r="7" fill="#f2a0a8" opacity=".6" />
        {hat}
      </g>
      <g className="zz" fill="var(--color-mute)" fontSize="22">
        <text x="52" y="-40">
          z
        </text>
        <text x="68" y="-60" fontSize="28">
          z
        </text>
      </g>
      <ellipse className="paw l" cx="-26" cy="72" rx="15" ry="11" fill={belly} />
      <ellipse className="paw r" cx="26" cy="72" rx="15" ry="11" fill={belly} />
    </svg>
  );
}
