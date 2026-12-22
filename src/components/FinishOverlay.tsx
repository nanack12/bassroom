import type { FINISHES } from '../domain/bassLook';

/**
 * Clear-coat look: a soft highlight from the top-left and a darker rim, drawn over the head's
 * outline. Two gradient fills, no filters, so it costs nothing while the tuner runs.
 */
export function FinishOverlay({
  uid,
  d,
  finish,
}: {
  uid: string;
  d: string;
  finish: (typeof FINISHES)[keyof typeof FINISHES];
}) {
  const sheen = `${uid}-sheen`,
    depth = `${uid}-depth`;
  return (
    <g aria-hidden="true" pointerEvents="none">
      <defs>
        <linearGradient id={sheen} x1=".05" y1="0" x2=".75" y2="1">
          <stop stopColor="#fff" stopOpacity={finish.gloss} />
          <stop offset=".4" stopColor="#fff" stopOpacity={finish.gloss * 0.22} />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <radialGradient id={depth} cx=".5" cy=".42" r=".72">
          <stop offset=".55" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity={finish.depth} />
        </radialGradient>
      </defs>
      <path d={d} fill={`url(#${depth})`} />
      <path d={d} fill={`url(#${sheen})`} />
    </g>
  );
}
