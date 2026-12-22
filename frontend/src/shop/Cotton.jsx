// Original botanical line work drawn in the page, with no external asset files.
function Leaf({ x, y, angle, scale = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
      <path d="M0 0Q-18 -2 -33 -22L-24 -22Q-42 -37 -42 -55L-27 -46Q-27 -69 -14 -87L-3 -66Q6 -74 9 -85 Q23 -60 18 -42L31 -52Q32 -18 0 0Z" />
      <path d="M0 0 Q-3 -44 -14 -87 M-4 -31 Q-21 -34 -35 -49 M-5 -38 Q9 -51 10 -71 M-2 -15 Q14 -25 26 -43 M-2 -12 L-23 -19 M-7 -48 Q-18 -58 -22 -67" />
      {Array.from({ length: 6 }, (_, i) => (
        <path
          key={i}
          strokeWidth=".7"
          d={`M${-2 - i} ${-17 - i * 2}q-12 -3 -22 -14 m${25 - i} ${5 - i * 2}q7 -8 11 -17`}
        />
      ))}
    </g>
  );
}
function Boll({ x, y, angle = 0, scale = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${scale})`}>
      <path
        fill="var(--paper)"
        d="M-32 -14Q-53 -20 -52 -41Q-55 -53 -46 -61Q-46 -75 -28 -77Q-24 -90 -7 -87Q6 -95 20 -84Q34 -85 41 -69Q58 -66 57 -43Q63 -17 28 -8L0 0Z"
      />
      <path d="M-13 -7 Q-31 -25 -24 -45 Q-37 -62 -23 -79 M13 -7 Q32 -31 21 -46 Q32 -68 13 -79 M-50 -52 Q-37 -55 -29 -41 M24 -36 Q39 -56 56 -44 M-17 -47Q-12 -62 4 -55" />
      <path
        d="M0 3 Q-29 8 -60 -26Q-30 -13 -16 -21L-7 -14L0 -41L12 -17L28 -20Q38 -12 62 -29Q32 7 4 3L0 14Z"
        fill="var(--paper)"
      />
      {Array.from({ length: 8 }, (_, i) => (
        <path
          key={i}
          strokeWidth=".88"
          d={`M0 0Q-13 -${i + 1} -${i * 5 + 11} -${i * 1.7 + 5} M2 0Q17 -${i + 1} ${i * 5 + 11} -${i * 1.7 + 5} M1 1L${i * 2 - 6} ${-18 - (i % 4) * 2}`}
        />
      ))}
    </g>
  );
}
export function Cotton({ className = "" }) {
  return (
    <svg
      className={"cotton " + className}
      aria-hidden="true"
      viewBox="0 0 340 560"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
      strokeLinecap="round"
    >
      <path d="M307 591Q194 476 160 292Q140 196 104 139Q80 103 92 67 M297 590Q197 480 156 293Q142 204 111 155 M193 412Q159 335 80 309Q68 287 58 270 M171 341Q158 277 215 208Q235 175 225 133 M174 346Q157 284 217 209 M215 204Q199 188 197 150 M159 291Q93 248 68 203 M145 226Q145 154 164 113 M242 502Q195 380 266 318 M257 523Q157 452 96 455 M164 369Q115 346 97 355 M219 425Q232 390 278 389 M271 541Q214 486 164 504" />
      <Boll x={57} y={276} angle={-38} scale={0.95} />
      <Boll x={225} y={136} angle={22} scale={1.15} />
      <Boll x={95} y={79} angle={-21} scale={0.75} />
      <Boll x={262} y={327} angle={31} scale={0.85} />
      <Boll x={99} y={455} angle={-65} scale={0.9} />
      <Leaf x={107} y={145} angle={-46} scale={1.2} />
      <Leaf x={157} y={292} angle={-19} scale={0.95} />
      <Leaf x={145} y={214} angle={25} scale={1.15} />
      <Leaf x={210} y={217} angle={65} scale={1.18} />
      <Leaf x={173} y={350} angle={35} scale={1.05} />
      <Leaf x={124} y={353} angle={-84} scale={0.92} />
      <Leaf x={222} y={461} angle={54} scale={1.34} />
      <Leaf x={192} y={420} angle={-48} scale={0.81} />
      <Leaf x={190} y={502} angle={-83} scale={1.16} />
    </svg>
  );
}
