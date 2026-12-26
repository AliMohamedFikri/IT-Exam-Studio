import { DiagramKind } from '../types/exam';

interface QuestionDiagramProps {
  diagram: DiagramKind;
}

export function QuestionDiagram({ diagram }: QuestionDiagramProps) {
  return (
    <figure className="my-5 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-900/70">
      <div className="mb-3 flex items-center justify-between gap-2">
        <figcaption className="text-xs font-semibold tracking-wide text-slate-700 dark:text-slate-300">
          {diagram.title}
        </figcaption>
      </div>

      {diagram.type === 'matrix' && (
        <div className="flex justify-center">
          <div
            className="inline-grid gap-1.5 rounded-lg border border-slate-300 bg-white p-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
            style={{
              gridTemplateColumns: `repeat(${diagram.cells[0]?.length ?? 3}, minmax(3rem, 1fr))`,
            }}
          >
            {diagram.cells.map((row, r) =>
              row.map((val, c) => {
                const isHi = diagram.highlight?.some(([hr, hc]) => hr === r && hc === c);
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`flex h-11 items-center justify-center rounded-md border font-semibold ${
                      isHi
                        ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200'
                    }`}
                  >
                    {val}
                  </div>
                );
              }),
            )}
          </div>
        </div>
      )}

      {diagram.type === 'adjacency-grid' && (
        <div className="flex flex-col items-center gap-2">
          <div
            className="inline-grid gap-1.5 rounded-lg border border-slate-300 bg-white p-3 font-mono text-sm tabular-nums dark:border-slate-700 dark:bg-slate-950"
            style={{ gridTemplateColumns: `repeat(${diagram.grid[0]?.length ?? 3}, minmax(3.5rem, 1fr))` }}
          >
            {diagram.grid.map((row, r) =>
              row.map((val, c) => {
                const isP = diagram.p[0] === r && diagram.p[1] === c;
                const isQ = diagram.q[0] === r && diagram.q[1] === c;
                return (
                  <div
                    key={`${r}-${c}`}
                    className={`relative flex h-12 flex-col items-center justify-center rounded-md border font-semibold ${
                      val === 1
                        ? 'border-blue-300 bg-blue-50 text-blue-900 dark:border-blue-700 dark:bg-blue-950/60 dark:text-blue-200'
                        : 'border-slate-200 bg-slate-100 text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-500'
                    }`}
                  >
                    <span>{val}</span>
                    {isP && (
                      <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400">
                        p
                      </span>
                    )}
                    {isQ && (
                      <span className="text-[10px] font-bold text-teal-700 dark:text-teal-400">
                        q
                      </span>
                    )}
                  </div>
                );
              }),
            )}
          </div>
        </div>
      )}

      {diagram.type === 'histogram-bars' && (
        <svg
          viewBox="0 0 380 140"
          role="img"
          aria-label={diagram.title}
          className="mx-auto h-36 w-full max-w-md"
        >
          <line x1="32" y1="112" x2="360" y2="112" stroke="currentColor" className="text-slate-300 dark:text-slate-700" strokeWidth="1" />
          <line x1="32" y1="16" x2="32" y2="112" stroke="currentColor" className="text-slate-300 dark:text-slate-700" strokeWidth="1" />
          {diagram.counts.map((count, i) => {
            const maxC = Math.max(...diagram.counts, 1);
            const barH = (count / maxC) * 86;
            const x = 44 + i * 38;
            return (
              <g key={i}>
                <rect
                  x={x}
                  y={112 - barH}
                  width="24"
                  height={barH}
                  rx="2"
                  className="fill-blue-700 dark:fill-blue-500"
                />
                <text
                  x={x + 12}
                  y={107 - barH}
                  textAnchor="middle"
                  className="fill-slate-700 font-mono text-[10px] dark:fill-slate-300"
                >
                  {count}
                </text>
                <text
                  x={x + 12}
                  y="128"
                  textAnchor="middle"
                  className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400"
                >
                  {diagram.levels[i]}
                </text>
              </g>
            );
          })}
        </svg>
      )}

      {diagram.type === 'intensity-curves' && (
        <svg
          viewBox="0 0 360 155"
          role="img"
          aria-label={diagram.title}
          className="mx-auto h-40 w-full max-w-md"
        >
          <rect x="40" y="15" width="220" height="115" fill="none" stroke="currentColor" className="text-slate-300 dark:text-slate-700" strokeWidth="1" />
          {/* Identity */}
          <line x1="40" y1="130" x2="260" y2="15" stroke="currentColor" strokeDasharray="4 4" className="text-slate-400 dark:text-slate-600" strokeWidth="1.2" />
          {/* Negative */}
          <line x1="40" y1="15" x2="260" y2="130" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="1.8" />
          {/* Log / gamma < 1 */}
          <path d="M 40 130 Q 85 28, 260 15" fill="none" className="stroke-blue-700 dark:stroke-blue-400" strokeWidth="2.2" />
          {/* gamma > 1 */}
          <path d="M 40 130 Q 210 118, 260 15" fill="none" className="stroke-teal-700 dark:stroke-teal-400" strokeWidth="2.2" />
          <text x="150" y="148" textAnchor="middle" className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400">Input intensity r</text>
          <text x="16" y="74" textAnchor="middle" transform="rotate(-90 16 74)" className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400">Output s</text>
          {/* Legend */}
          <g className="font-sans text-[10px]">
            <line x1="276" y1="36" x2="294" y2="36" className="stroke-blue-700 dark:stroke-blue-400" strokeWidth="2" />
            <text x="299" y="39" className="fill-slate-700 dark:fill-slate-300">Log / γ &lt; 1</text>
            <line x1="276" y1="58" x2="294" y2="58" className="stroke-teal-700 dark:stroke-teal-400" strokeWidth="2" />
            <text x="299" y="61" className="fill-slate-700 dark:fill-slate-300">γ &gt; 1</text>
            <line x1="276" y1="80" x2="294" y2="80" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="2" />
            <text x="299" y="83" className="fill-slate-700 dark:fill-slate-300">Negative</text>
            <line x1="276" y1="102" x2="294" y2="102" strokeDasharray="3 3" className="stroke-slate-400" strokeWidth="1.5" />
            <text x="299" y="105" className="fill-slate-700 dark:fill-slate-300">Identity</text>
          </g>
        </svg>
      )}

      {diagram.type === 'freq-filters' && (
        <svg
          viewBox="0 0 380 150"
          role="img"
          aria-label={diagram.title}
          className="mx-auto h-36 w-full max-w-md"
        >
          <line x1="40" y1="120" x2="270" y2="120" stroke="currentColor" className="text-slate-300 dark:text-slate-700" strokeWidth="1" />
          <line x1="40" y1="18" x2="40" y2="120" stroke="currentColor" className="text-slate-300 dark:text-slate-700" strokeWidth="1" />
          {/* D0 vertical marker */}
          <line x1="145" y1="18" x2="145" y2="120" stroke="currentColor" strokeDasharray="3 3" className="text-slate-400" strokeWidth="1" />
          <text x="145" y="135" textAnchor="middle" className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400">D0</text>
          <text x="28" y="28" textAnchor="end" className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400">1.0</text>
          <text x="28" y="72" textAnchor="end" className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400">0.5</text>
          <text x="28" y="122" textAnchor="end" className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400">0</text>
          {/* Ideal LPF */}
          <path d="M 40 24 L 145 24 L 145 120 L 265 120" fill="none" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="1.8" />
          {/* Butterworth n=2 LPF */}
          <path d="M 40 24 C 105 24, 125 36, 145 72 C 165 108, 195 117, 265 119" fill="none" className="stroke-blue-700 dark:stroke-blue-400" strokeWidth="2.2" />
          {/* Gaussian LPF */}
          <path d="M 40 24 C 85 26, 118 42, 145 61 C 175 82, 205 112, 265 118" fill="none" className="stroke-teal-700 dark:stroke-teal-400" strokeWidth="2.2" />
          {/* Legend */}
          <g className="font-sans text-[10px]">
            <line x1="286" y1="36" x2="304" y2="36" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="2" />
            <text x="310" y="39" className="fill-slate-700 dark:fill-slate-300">Ideal (ringing)</text>
            <line x1="286" y1="58" x2="304" y2="58" className="stroke-blue-700 dark:stroke-blue-400" strokeWidth="2" />
            <text x="310" y="61" className="fill-slate-700 dark:fill-slate-300">Butterworth n=2</text>
            <line x1="286" y1="80" x2="304" y2="80" className="stroke-teal-700 dark:stroke-teal-400" strokeWidth="2" />
            <text x="310" y="83" className="fill-slate-700 dark:fill-slate-300">Gaussian</text>
          </g>
        </svg>
      )}

      {diagram.type === 'noise-pdfs' && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { name: 'Gaussian', d: 'M 4 46 C 18 46, 28 8, 40 8 C 52 8, 62 46, 76 46' },
            { name: 'Rayleigh', d: 'M 4 46 L 18 46 C 24 46, 28 10, 38 14 C 48 18, 56 44, 76 46' },
            { name: 'Exponential', d: 'M 4 46 L 16 46 L 16 10 C 26 24, 42 42, 76 46' },
            { name: 'Impulse', d: 'M 4 46 L 18 46 L 18 16 M 18 46 L 62 46 L 62 10 M 62 46 L 76 46' },
          ].map((item) => (
            <div key={item.name} className="rounded-lg border border-slate-200 bg-white p-2 text-center dark:border-slate-800 dark:bg-slate-950">
              <svg viewBox="0 0 80 54" className="mx-auto h-12 w-full">
                <line x1="4" y1="46" x2="76" y2="46" stroke="currentColor" className="text-slate-300 dark:text-slate-700" strokeWidth="1" />
                <path d={item.d} fill="none" className="stroke-blue-700 dark:stroke-blue-400" strokeWidth="2" />
              </svg>
              <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">{item.name}</span>
            </div>
          ))}
        </div>
      )}

      {diagram.type === 'hsi-model' && (
        <svg viewBox="0 0 360 150" role="img" aria-label={diagram.title} className="mx-auto h-36 w-full max-w-sm">
          {/* Vertical intensity axis */}
          <line x1="120" y1="18" x2="120" y2="132" stroke="currentColor" className="text-slate-400" strokeWidth="1.5" />
          <text x="120" y="13" textAnchor="middle" className="fill-slate-700 font-mono text-[10px] dark:fill-slate-300">I = 1 (White)</text>
          <text x="120" y="145" textAnchor="middle" className="fill-slate-700 font-mono text-[10px] dark:fill-slate-300">I = 0 (Black)</text>
          {/* Triangle cross section */}
          <polygon points="120,26 42,76 198,76" fill="none" className="stroke-blue-700 dark:stroke-blue-400" strokeWidth="2" />
          <polygon points="120,126 42,76 198,76" fill="none" className="stroke-slate-400 dark:stroke-slate-600" strokeWidth="1.5" />
          <text x="208" y="79" className="fill-slate-700 font-mono text-[10px] dark:fill-slate-300">Red (H = 0°)</text>
          <text x="20" y="79" textAnchor="middle" className="fill-slate-700 font-mono text-[10px] dark:fill-slate-300">Cyan</text>
          <line x1="120" y1="76" x2="198" y2="76" className="stroke-teal-700 dark:stroke-teal-400" strokeWidth="1.8" />
          <text x="159" y="70" textAnchor="middle" className="fill-teal-700 font-mono text-[10px] dark:fill-teal-400">Saturation S</text>
        </svg>
      )}

      {diagram.type === 'jpeg-pipeline' && (
        <div className="flex flex-wrap items-center justify-center gap-2 text-xs font-medium">
          {[
            { label: '8×8 Block (−128)', lossy: false },
            { label: '2D DCT', lossy: false },
            { label: 'Quantization (Lossy)', lossy: true },
            { label: 'Zigzag + RLC', lossy: false },
            { label: 'Huffman', lossy: false },
          ].map((step, i) => (
            <div key={step.label} className="flex items-center gap-2">
              <span
                className={`rounded-md border px-2.5 py-1.5 font-mono text-[11px] ${
                  step.lossy
                    ? 'border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-600 dark:bg-amber-950/60 dark:text-amber-300'
                    : 'border-slate-300 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200'
                }`}
              >
                {step.label}
              </span>
              {i < 4 && <span className="text-slate-400" aria-hidden="true">→</span>}
            </div>
          ))}
        </div>
      )}

      {diagram.type === 'quadtree' && (
        <svg viewBox="0 0 280 120" role="img" aria-label={diagram.title} className="mx-auto h-32 w-full max-w-xs">
          <rect x="20" y="12" width="96" height="96" fill="none" stroke="currentColor" className="text-slate-700 dark:text-slate-300" strokeWidth="1.5" />
          <line x1="68" y1="12" x2="68" y2="108" stroke="currentColor" className="text-blue-700 dark:text-blue-400" strokeWidth="1.5" />
          <line x1="20" y1="60" x2="116" y2="60" stroke="currentColor" className="text-blue-700 dark:text-blue-400" strokeWidth="1.5" />
          <line x1="92" y1="60" x2="92" y2="108" stroke="currentColor" className="text-teal-700 dark:text-teal-400" strokeWidth="1.2" />
          <line x1="68" y1="84" x2="116" y2="84" stroke="currentColor" className="text-teal-700 dark:text-teal-400" strokeWidth="1.2" />
          <text x="44" y="40" textAnchor="middle" className="fill-slate-600 font-mono text-[10px] dark:fill-slate-400">R1</text>
          <text x="92" y="40" textAnchor="middle" className="fill-slate-600 font-mono text-[10px] dark:fill-slate-400">R2</text>
          <text x="44" y="88" textAnchor="middle" className="fill-slate-600 font-mono text-[10px] dark:fill-slate-400">R3</text>
          <text x="80" y="75" textAnchor="middle" className="fill-slate-600 font-mono text-[8px] dark:fill-slate-400">R41</text>
          <text x="104" y="75" textAnchor="middle" className="fill-slate-600 font-mono text-[8px] dark:fill-slate-400">R42</text>
          <text x="80" y="99" textAnchor="middle" className="fill-slate-600 font-mono text-[8px] dark:fill-slate-400">R43</text>
          <text x="104" y="99" textAnchor="middle" className="fill-slate-600 font-mono text-[8px] dark:fill-slate-400">R44</text>
          {/* Arrow */}
          <text x="138" y="64" className="fill-slate-400 text-sm">→</text>
          {/* Tree */}
          <circle cx="215" cy="24" r="5" className="fill-slate-700 dark:fill-slate-300" />
          <line x1="215" y1="29" x2="175" y2="62" stroke="currentColor" className="text-slate-400" strokeWidth="1.2" />
          <line x1="215" y1="29" x2="202" y2="62" stroke="currentColor" className="text-slate-400" strokeWidth="1.2" />
          <line x1="215" y1="29" x2="228" y2="62" stroke="currentColor" className="text-slate-400" strokeWidth="1.2" />
          <line x1="215" y1="29" x2="255" y2="62" stroke="currentColor" className="text-blue-700 dark:text-blue-400" strokeWidth="1.2" />
          <circle cx="175" cy="62" r="4" className="fill-slate-500" />
          <circle cx="202" cy="62" r="4" className="fill-slate-500" />
          <circle cx="228" cy="62" r="4" className="fill-slate-500" />
          <circle cx="255" cy="62" r="4" className="fill-blue-700 dark:fill-blue-400" />
          <line x1="255" y1="66" x2="236" y2="96" stroke="currentColor" className="text-teal-700 dark:text-teal-400" strokeWidth="1" />
          <line x1="255" y1="66" x2="249" y2="96" stroke="currentColor" className="text-teal-700 dark:text-teal-400" strokeWidth="1" />
          <line x1="255" y1="66" x2="262" y2="96" stroke="currentColor" className="text-teal-700 dark:text-teal-400" strokeWidth="1" />
          <line x1="255" y1="66" x2="275" y2="96" stroke="currentColor" className="text-teal-700 dark:text-teal-400" strokeWidth="1" />
        </svg>
      )}

      {diagram.type === 'hough-space' && (
        <svg viewBox="0 0 360 130" role="img" aria-label={diagram.title} className="mx-auto h-32 w-full max-w-md">
          {/* Image space */}
          <rect x="20" y="16" width="110" height="90" fill="none" stroke="currentColor" className="text-slate-300 dark:text-slate-700" strokeWidth="1" />
          <line x1="32" y1="92" x2="118" y2="28" className="stroke-blue-700 dark:stroke-blue-400" strokeWidth="1.5" strokeDasharray="3 2" />
          <circle cx="48" cy="80" r="4" className="fill-blue-700 dark:fill-blue-400" />
          <circle cx="75" cy="60" r="4" className="fill-teal-700 dark:fill-teal-400" />
          <circle cx="102" cy="40" r="4" className="fill-amber-600 dark:fill-amber-400" />
          <text x="75" y="120" textAnchor="middle" className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400">Image Space (x, y)</text>
          <text x="160" y="65" textAnchor="middle" className="fill-slate-400 text-sm">→</text>
          {/* Parameter space */}
          <rect x="190" y="16" width="150" height="90" fill="none" stroke="currentColor" className="text-slate-300 dark:text-slate-700" strokeWidth="1" />
          <line x1="190" y1="61" x2="340" y2="61" stroke="currentColor" className="text-slate-200 dark:text-slate-800" strokeWidth="1" />
          <path d="M 190 42 Q 245 20, 275 56 T 340 84" fill="none" className="stroke-blue-700 dark:stroke-blue-400" strokeWidth="1.6" />
          <path d="M 190 66 Q 230 88, 275 56 T 340 34" fill="none" className="stroke-teal-700 dark:stroke-teal-400" strokeWidth="1.6" />
          <path d="M 190 92 Q 240 68, 275 56 T 340 52" fill="none" className="stroke-amber-600 dark:stroke-amber-400" strokeWidth="1.6" />
          <circle cx="275" cy="56" r="4.5" fill="none" className="stroke-slate-900 dark:stroke-white" strokeWidth="1.8" />
          <text x="265" y="120" textAnchor="middle" className="fill-slate-500 font-mono text-[10px] dark:fill-slate-400">Parameter Space (ρ, θ)</text>
        </svg>
      )}

      {diagram.caption && (
        <p className="mt-3 text-center text-xs text-slate-500 dark:text-slate-400">
          {diagram.caption}
        </p>
      )}
    </figure>
  );
}
