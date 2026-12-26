import { memo, type ReactNode } from "react";
import { alongA, alongB, Box, Layer, lying, shade, Shadow, X, Y } from "./office-iso";
import type { Key } from "./office-round";

const times = (n: number, f: (i: number) => ReactNode) => Array.from({ length: n }, (_, i) => f(i));

/** Where each desk starts on the grid. Its cat sits behind it, at a + 1.1, b - 0.6. */
export const DESKS: Record<Key, { a: number; b: number }> = {
  scout: { a: 1.4, b: 7.3 },
  analyst: { a: 1.6, b: 2.3 },
  clerk: { a: 6.5, b: 2 },
  judge: { a: 7, b: 7.4 },
};

/** Floor, rug and the things standing against the walls. Nothing here changes while the bot works. */
export const Floor = memo(function Floor() {
  return (
    <Layer near={0}>
      <defs>
        <radialGradient id="office-ground">
          <stop offset="0" stopColor="#000" stopOpacity=".5" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="500" cy="432" rx="500" ry="238" fill="url(#office-ground)" />
      <Box a={-0.25} b={-0.25} w={10.4} d={10.4} h={18} up={-18} color="#8d6a55" />
      <Box a={0} b={0} w={10} d={10} h={0} color="#c99a6b" top="#c99a6b" />
      <g transform={lying(0, 0)}>
        {times(20, (row) =>
          times(5, (i) => (
            <rect
              key={`${row}-${i}`}
              x={Math.max(0, i * 115 - (row % 3) * 38)}
              y={row * 23}
              width={Math.min(115, 460 - Math.max(0, i * 115 - (row % 3) * 38))}
              height="23"
              fill={["#d0a173", "#c69563", "#cc9c6c", "#bf8e5d"][(row * 5 + i * 3) % 4]}
              stroke="#a87a4e"
              strokeWidth=".8"
            />
          )),
        )}
        {/* round rug with a paw in the middle */}
        <g transform="translate(230 230)">
          <circle r="124" fill="#1b1430" opacity=".18" cx="3" cy="3" />
          <circle r="121" fill="#f3e3cf" />
          <circle r="121" fill="none" stroke="#fffaf0" strokeWidth="6" strokeDasharray="2 6" />
          <circle r="108" fill="#d9707f" />
          <circle r="94" fill="none" stroke="#f3c6c0" strokeWidth="4" />
          <circle r="84" fill="none" stroke="#f3c6c0" strokeWidth="2" strokeDasharray="9 7" />
          <circle r="66" fill="#e58d95" />
        </g>
      </g>
    </Layer>
  );
});

const BOOKS = ["#d9574a", "#4a86c5", "#e8b54a", "#58a47c", "#8d6cc0", "#e9e1d2", "#d98a4e"];

export const Fixtures = memo(function Fixtures() {
  return (
    <>
      {/* bookshelf by the left wall */}
      <Layer near={8.6}>
        <Shadow a={0.1} b={8.3} w={0.8} d={1.5} />
        <Box a={0.1} b={8.3} w={0.75} d={1.5} h={118} color="#8a5a44" />
        <g transform={alongB(0.85, 9.8, 118)}>
          {[0, 1, 2, 3].map((row) => (
            <g key={row} transform={`translate(5 ${6 + row * 28})`}>
              <rect width="59" height="24" fill="#4d3027" />
              {row === 1 ? (
                <>
                  <rect x="4" y="12" width="15" height="12" rx="2" fill="#e9e1d2" />
                  <path d="M11 13q-9-6-6-13 6 4 6 12 1-9 8-10 0 8-8 11z" fill="#58a47c" />
                  <path d="M40 24v-4h12v4zM43 20v-3h6v3zM39 4h14q0 13-7 13T39 4z" fill="#ffd34d" />
                </>
              ) : (
                times(9, (i) => {
                  const tall = 15 + ((i * 7 + row * 5) % 8);
                  return (
                    <rect
                      key={i}
                      x={2 + i * 6.1}
                      y={24 - tall}
                      width="5.2"
                      height={tall}
                      rx=".8"
                      fill={BOOKS[(i * 3 + row * 2) % 7]}
                    />
                  );
                })
              )}
            </g>
          ))}
        </g>
        <Box a={0.25} b={8.6} w={0.45} d={0.6} h={16} up={118} color="#d9885a" />
      </Layer>

      {/* sofa */}
      <Layer near={5}>
        <Shadow a={0.35} b={4.2} w={1.25} d={2.6} />
        <Box a={0.3} b={4.2} w={0.4} d={2.6} h={46} color="#4f7f8f" />
        <Box a={0.65} b={4.2} w={0.9} d={2.6} h={20} color="#5b93a5" />
        <Box a={0.65} b={4.5} w={0.85} d={0.98} h={7} up={20} color="#74afc0" />
        <Box a={0.65} b={5.5} w={0.85} d={0.98} h={7} up={20} color="#74afc0" />
        <Box a={0.4} b={4.05} w={1.15} d={0.4} h={32} color="#5b93a5" />
        <Box a={0.4} b={6.5} w={1.15} d={0.4} h={32} color="#5b93a5" />
        <g transform={alongB(0.95, 6.3, 48)}>
          <rect width="24" height="22" rx="5" fill="#ffcf6b" />
          <path d="M4 4l16 14M20 4L4 18" stroke="#e0a53a" strokeWidth="2" />
        </g>
      </Layer>

      {/* water cooler and coffee bar by the right wall */}
      <Layer near={9.6}>
        <Shadow a={8.95} b={0.2} w={0.8} d={0.8} />
        <Box a={8.95} b={0.2} w={0.75} d={0.75} h={52} color="#e8ecf2" />
        <g transform={alongA(8.95, 0.95, 52)}>
          <rect x="7" y="8" width="21" height="15" rx="2" fill="#5b6675" />
          <path d="M12 9v5M22 9v5" stroke="#8fd7ff" strokeWidth="3" />
          <rect x="7" y="28" width="21" height="18" rx="2" fill="#cdd5df" />
        </g>
        <ellipse cx={X(9.33, 0.58)} cy={Y(9.33, 0.58) - 54} rx="16" ry="8" fill="#6fb9e6" />
        <path
          d={`M${X(9.33, 0.58) - 16} ${Y(9.33, 0.58) - 88}v34a16 8 0 0 0 32 0v-34z`}
          fill="#8fd7ff"
          opacity=".78"
        />
        <ellipse cx={X(9.33, 0.58)} cy={Y(9.33, 0.58) - 88} rx="16" ry="8" fill="#c8f0ff" />
        {[0, 1, 2].map((i) => (
          <circle
            key={i}
            className="bubble-up"
            cx={X(9.33, 0.58) - 6 + i * 6}
            cy={Y(9.33, 0.58) - 56}
            r="2.4"
            fill="#fff"
            style={{ animationDelay: `${i * 0.9}s` }}
          />
        ))}
      </Layer>
      <Layer near={2}>
        <Shadow a={1} b={0.15} w={4} d={0.8} />
        <Box a={1} b={0.15} w={4} d={0.75} h={30} color="#9b6a4b" top="#e9dcc8" />
        <g transform={alongA(1, 0.9, 30)}>
          {[0, 1, 2, 3].map((i) => (
            <g key={i}>
              <rect
                x={4 + i * 45}
                y="5"
                width="41"
                height="21"
                rx="2"
                fill="#a97756"
                stroke="#6e4534"
              />
              <rect x={19 + i * 45} y="13" width="11" height="3" rx="1.5" fill="#ffd98a" />
            </g>
          ))}
        </g>
        {/* coffee machine, cups, fruit */}
        <Box a={4.1} b={0.25} w={0.6} d={0.5} h={34} up={30} color="#c3463c" />
        <g transform={alongA(4.1, 0.75, 64)}>
          <rect x="5" y="12" width="18" height="17" fill="#3a2222" />
          <rect x="10" y="20" width="8" height="8" rx="1" fill="#fff" />
          <circle cx="8" cy="6" r="2" fill="#5fe3a1" />
          <circle cx="15" cy="6" r="2" fill="#ffd34d" />
        </g>
        <g className="steam-up" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round">
          <path d={`M${X(4.4, 0.75)} ${Y(4.4, 0.75) - 50}q-4-6 0-11t0-11`} opacity=".7" />
        </g>
        <ellipse cx={X(1.6, 0.5)} cy={Y(1.6, 0.5) - 32} rx="17" ry="7" fill="#e9e1d2" />
        <circle cx={X(1.6, 0.5) - 6} cy={Y(1.6, 0.5) - 38} r="6" fill="#e5533d" />
        <circle cx={X(1.6, 0.5) + 6} cy={Y(1.6, 0.5) - 38} r="6" fill="#ffb347" />
        <circle cx={X(1.6, 0.5)} cy={Y(1.6, 0.5) - 43} r="6" fill="#8ac75e" />
      </Layer>

      {/* cat tree */}
      <Layer near={14.4}>
        <Shadow a={4.7} b={8.7} w={1.2} d={1.1} />
        <Box a={4.7} b={8.7} w={1.2} d={1.1} h={7} color="#b99a86" />
        <path d={`M${X(5.15, 9.1)} ${Y(5.15, 9.1) - 5}v-60`} stroke="#d8c3a4" strokeWidth="11" />
        {times(7, (i) => (
          <path
            key={i}
            d={`M${X(5.15, 9.1) - 5.5} ${Y(5.15, 9.1) - 12 - i * 8}l11 4`}
            stroke="#a98c68"
            strokeWidth="1.6"
          />
        ))}
        <Box a={5.2} b={8.8} w={0.85} d={0.8} h={6} up={34} color="#e39aa6" />
        <Box a={4.65} b={8.65} w={1} d={0.95} h={9} up={64} color="#e39aa6" />
        <g className="toy">
          <path d={`M${X(5.9, 9.4)} ${Y(5.9, 9.4) - 44}v18`} stroke="#fff" strokeWidth="1.4" />
          <circle cx={X(5.9, 9.4)} cy={Y(5.9, 9.4) - 22} r="6" fill="#ffd34d" />
        </g>
      </Layer>

      {/* the robot that keeps the floor clean */}
      <Layer near={18}>
        <g className="robot">
          <ellipse cx={X(9, 9)} cy={Y(9, 9) + 3} rx="25" ry="12" fill="#1b1430" opacity=".25" />
          <path d={`M${X(9, 9) - 24} ${Y(9, 9) - 7}v7a24 12 0 0 0 48 0v-7z`} fill="#aeb8c8" />
          <ellipse cx={X(9, 9)} cy={Y(9, 9) - 7} rx="24" ry="12" fill="#f2f5fa" />
          <ellipse cx={X(9, 9)} cy={Y(9, 9) - 8} rx="9" ry="4.5" fill="#3b4157" />
          <circle className="led" cx={X(9, 9)} cy={Y(9, 9) - 8} r="2" fill="#5fe3a1" />
          <path
            d={`M${X(9, 9) - 16} ${Y(9, 9) - 14}l-3-9 8 5zM${X(9, 9) + 16} ${Y(9, 9) - 14}l3-9-8 5z`}
            fill="#dfe5ee"
          />
        </g>
      </Layer>

      <Plant a={7} b={9.5} />
      <Plant a={5.9} b={0.55} small />
      <Plant a={0.6} b={7.35} small />
    </>
  );
});

function Plant({ a, b, small }: { a: number; b: number; small?: boolean }) {
  const s = small ? 0.72 : 1;
  const leaf = "M0 0q-15-24-3-56 17 26 3 56z";
  return (
    <Layer near={a + b}>
      <ellipse cx={X(a, b)} cy={Y(a, b) + 2} rx={24 * s} ry={11 * s} fill="#1b1430" opacity=".25" />
      <g transform={`translate(${X(a, b)} ${Y(a, b)}) scale(${s})`}>
        <path d="M-18-28h36l-5 30q-13 7-26 0z" fill="#e9e1d2" />
        <path d="M4-28h14l-5 30q-5 3-9 4z" fill="#c9bda9" />
        <path d="M-14-16l28 0" stroke="#d9707f" strokeWidth="4" strokeDasharray="5 4" />
        <ellipse cy="-28" rx="18" ry="7" fill="#5d3b2c" />
        <g className="leaves" transform="translate(0 -28)">
          {[-62, -38, 60, 36, -14, 14].map((turn, i) => (
            <g key={turn} transform={`rotate(${turn}) scale(${1 + (i % 3) * 0.1})`}>
              <path d={leaf} fill={["#3f9464", "#4fae7c", "#378558"][i % 3]} />
              <path d="M0-4q-4-22-2-42" stroke="#8fdcae" strokeWidth="1.3" fill="none" />
            </g>
          ))}
        </g>
      </g>
    </Layer>
  );
}

/** A desk with its own cat's tools on it. The lid light and the lamp are on while that cat works. */
export const Workplace = memo(function Workplace({
  who,
  name,
  busy,
}: {
  who: Key;
  name: string;
  busy: boolean;
}) {
  const { a, b } = DESKS[who];
  const top = 36;
  const cloth = { scout: "#3f7d6a", analyst: "#5670b5", clerk: "#c9784f", judge: "#8b5bb0" }[who];
  return (
    <>
      <Layer near={a + b - 0.6}>
        <Shadow a={a} b={b - 1} w={2.2} d={1.9} />
        <Box a={a + 0.65} b={b - 1.15} w={0.95} d={0.22} h={62} color={cloth} />
        <Box a={a + 0.65} b={b - 0.95} w={0.95} d={0.7} h={8} up={16} color={cloth} />
      </Layer>
      <Layer near={a + b + 1.6}>
        <Box a={a + 0.06} b={b + 0.08} w={0.62} d={0.84} h={30} color="#9b6a4b" />
        <Box a={a + 1.52} b={b + 0.08} w={0.62} d={0.84} h={30} color="#9b6a4b" />
        <g transform={alongA(a, b + 0.92, 30)}>
          {[4, 71].map((x) => (
            <g key={x}>
              <rect x={x + 1} y="4" width="26" height="11" rx="1.5" fill="#a97756" />
              <rect x={x + 1} y="17" width="26" height="11" rx="1.5" fill="#a97756" />
              <path
                d={`M${x + 10} 9.5h8M${x + 10} 22.5h8`}
                stroke="#ffd98a"
                strokeWidth="2.4"
                strokeLinecap="round"
              />
            </g>
          ))}
        </g>
        <Box a={a - 0.05} b={b - 0.05} w={2.3} d={1.1} h={6} up={30} color="#d39a6d" />
        <path
          d={`M${X(a + 0.4, b)} ${Y(a + 0.4, b) - top + 3}L${X(a + 1.9, b)} ${Y(a + 1.9, b) - top + 3}`}
          stroke="#b57f55"
        />
        {/* desk mat and laptop, its lid towards us */}
        <rect
          transform={lying(a + 0.6, b + 0.14, top)}
          width="48"
          height="36"
          rx="4"
          fill={shade(cloth, 0.75)}
        />
        <Box a={a + 0.72} b={b + 0.2} w={0.8} d={0.5} h={2.5} up={top} color="#cfd6e2" />
        <g transform={alongA(a + 0.72, b + 0.72, top + 27)}>
          <rect width="37" height="26" rx="3" fill="#dfe5ee" />
          <rect width="37" height="26" rx="3" fill="none" stroke="#9aa5b8" />
          <g fill={busy ? "#2fbf85" : "#9aa5b8"} className={busy ? "lid" : ""}>
            <ellipse cx="18.5" cy="15.5" rx="4.6" ry="3.8" />
            <circle cx="12.8" cy="11" r="1.9" />
            <circle cx="16.4" cy="8.4" r="1.9" />
            <circle cx="20.8" cy="8.4" r="1.9" />
            <circle cx="24.2" cy="11" r="1.9" />
          </g>
        </g>
        {/* lamp */}
        <g transform={`translate(${X(a + 0.22, b + 0.3)} ${Y(a + 0.22, b + 0.3) - top})`}>
          <ellipse rx="8" ry="4" fill="#3b4157" />
          <path d="M0 0l-6-20 12-14" stroke="#3b4157" strokeWidth="3" fill="none" />
          <path d="M1-40l14 7-4 10-16-8z" fill="#ffcf6b" />
          {busy ? <path d="M-4-30l15 7 10 26h-34z" fill="#ffe9a8" opacity=".3" /> : null}
        </g>
        <Tools who={who} a={a} b={b} top={top} />
        {/* name plate */}
        <g transform={alongA(a + 0.12, b + 1.06, 30)}>
          <rect y="3" width="90" height="16" rx="3" fill="#2b2440" />
          <rect y="3" width="90" height="16" rx="3" fill="none" stroke="#ffd98a" />
          <text x="45" y="14.6" textAnchor="middle" fontSize="9.5" fontWeight="500" fill="#ffe9c9">
            {name}
          </text>
        </g>
      </Layer>
    </>
  );
});

function Tools({ who, a, b, top }: { who: Key; a: number; b: number; top: number }) {
  const at = (da: number, db: number) =>
    `translate(${X(a + da, b + db)} ${Y(a + da, b + db) - top})`;
  const mug = (color: string) => (
    <g transform={at(1.75, 0.72)}>
      <path d="M-5-10h10v9q-5 3-10 0z" fill={color} />
      <path d="M5-8q6 0 0 6" stroke={color} strokeWidth="2" fill="none" />
      <ellipse cy="-10" rx="5" ry="2.4" fill="#5d3b2c" />
      <path
        className="steam-up"
        d="M0-14q-3-4 0-7t0-7"
        stroke="#fff"
        strokeWidth="1.6"
        fill="none"
        opacity=".7"
      />
    </g>
  );
  if (who === "scout")
    return (
      <>
        {mug("#3f7d6a")}
        <g transform={at(1.9, 0.25)}>
          {times(5, (i) => (
            <g key={i}>
              <ellipse cy={-i * 3.4} rx="8" ry="4" fill="#c98a1b" />
              <ellipse cy={-i * 3.4 - 1.4} rx="8" ry="4" fill="#ffd34d" />
            </g>
          ))}
        </g>
        <g transform={lying(a + 0.1, b + 0.62, top)}>
          <rect width="20" height="15" fill="#fffdf6" />
          <path d="M3 4h13M3 8h9" stroke="#8f9ab3" strokeWidth="1.4" />
        </g>
      </>
    );
  if (who === "analyst")
    return (
      <>
        {mug("#5670b5")}
        <Box a={a + 1.72} b={b + 0.12} w={0.42} d={0.34} h={5} up={top} color="#d9574a" />
        <Box a={a + 1.75} b={b + 0.13} w={0.38} d={0.32} h={5} up={top + 5} color="#e8b54a" />
        <Box a={a + 1.73} b={b + 0.14} w={0.4} d={0.3} h={5} up={top + 10} color="#58a47c" />
        <g transform={lying(a + 0.08, b + 0.6, top)}>
          <rect width="22" height="16" fill="#fffdf6" />
          <path d="M3 12l5-6 4 4 7-8" stroke="#2fbf85" strokeWidth="1.8" fill="none" />
        </g>
      </>
    );
  if (who === "clerk")
    return (
      <>
        <Box a={a + 1.62} b={b + 0.12} w={0.52} d={0.42} h={14} up={top} color="#5b6675" />
        <g transform={alongA(a + 1.62, b + 0.54, top + 14)}>
          <rect x="3" y="2.5" width="18" height="5" fill="#a9f0c6" />
          <path d="M4 10.5h16" stroke="#fff" strokeWidth="2" strokeDasharray="2.4 2" />
        </g>
        {mug("#c9784f")}
        <g transform={at(0.3, 0.76)}>
          <path d="M-9 0l4-7h10l4 7q-9 5-18 0z" fill="#d9574a" />
          <path d="M-11-9q11-7 22 0l-3 4q-8-4-16 0z" fill="#a83a30" />
        </g>
      </>
    );
  return (
    <>
      {mug("#8b5bb0")}
      <g transform={at(1.9, 0.28)} stroke="#d9a050" strokeWidth="2.4" fill="none">
        <ellipse rx="8" ry="3.6" fill="#8a5a44" stroke="none" />
        <path d="M0 0v-26" />
        <g className="scale">
          <path d="M-13-24h26M-13-24l-5 10h10zM13-24l-5 10h10z" strokeWidth="1.6" />
          <path d="M-19-14q6 6 12 0zM7-14q6 6 12 0z" fill="#ffd34d" stroke="none" />
        </g>
      </g>
      <g transform={at(0.32, 0.74)}>
        <ellipse rx="10" ry="5" fill="#6e4534" />
        <ellipse cy="-3" rx="10" ry="5" fill="#a56f52" />
      </g>
    </>
  );
}

/** The machine that keeps the prices: its lights run only while prices really come in. */
export const Rack = memo(function Rack({ on }: { on: boolean }) {
  return (
    <Layer near={15.6}>
      <Shadow a={9} b={5.7} w={0.85} d={1.3} />
      <Box a={9} b={5.7} w={0.85} d={1.3} h={92} color="#3a4362" />
      <g transform={alongA(9, 7, 92)}>
        {times(6, (i) => (
          <g key={i} transform={`translate(4 ${6 + i * 14})`}>
            <rect width="31" height="11" rx="1.5" fill="#1d2338" />
            <path d="M3 4h12M3 7h12" stroke="#4b567c" strokeWidth="1.3" />
            {[19, 23.5, 28].map((x, k) => (
              <circle
                key={x}
                className={on ? "led" : ""}
                cx={x}
                cy="5.5"
                r="1.7"
                fill={on ? ["#5fe3a1", "#5fe3a1", "#ffd34d"][k] : "#4b567c"}
                style={{ animationDelay: `${((i * 5 + k * 3) % 7) * 0.19}s` }}
              />
            ))}
          </g>
        ))}
      </g>
      <g transform={alongB(9.85, 7, 92)}>
        {times(8, (i) => (
          <path key={i} d={`M10 ${14 + i * 8}h40`} stroke="#1d2338" strokeWidth="2.5" />
        ))}
      </g>
    </Layer>
  );
});
