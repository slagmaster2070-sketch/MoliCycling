import config from '../config.json';
// MoliCycling brand — original mark (derived from the MoliPoli peaks).
// Concept: an "M" drawn as two Apennine peaks, the Adriatic as a wave beneath,
// and a magenta bike wheel over the peaks — Molise, by bike.
// Geometry lives on a 64×64 grid; strokes use round caps/joins for a friendly,
// Apple-like softness. Colours: white on black, one magenta accent.

export const BRAND = { magenta: '#ff4fd8', white: '#ffffff', black: '#000000' };

export const MARK = {
  peaks: 'M9 47 L23.5 21.5 L32 35 L40.5 21.5 L55 47',
  wave: 'M11 55.5 q5.25 -4 10.5 0 t10.5 0 t10.5 0 t10.5 0',
  sun: { cx: 49, cy: 13.5, r: 6.5 },
};

export function LogoMark({ size = 28, tile = false, title }: { size?: number; tile?: boolean; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      {tile && <rect width="64" height="64" rx="14" fill={BRAND.black} />}
      <path d={MARK.peaks} fill="none" stroke={BRAND.white} strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d={MARK.wave} fill="none" stroke={BRAND.white} strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" />
      <circle {...MARK.sun} fill="none" stroke={BRAND.magenta} strokeWidth="3" />
      <path d={`M${MARK.sun.cx} ${MARK.sun.cy - MARK.sun.r} V${MARK.sun.cy + MARK.sun.r} M${MARK.sun.cx - MARK.sun.r} ${MARK.sun.cy} H${MARK.sun.cx + MARK.sun.r}`} stroke={BRAND.magenta} strokeWidth="1.4" />
      <circle cx={MARK.sun.cx} cy={MARK.sun.cy} r="1.8" fill={BRAND.magenta} />
    </svg>
  );
}

/** Mark + wordmark from config.json: "Moli" in white, "Cycling" in magenta. */
export function Logo({ size = 26 }: { size?: number }) {
  return (
    <span className="logo" aria-label="MoliCycling">
      <LogoMark size={size} />
      <span className="logo-word" aria-hidden><span>{config.wordmark[0]}</span><span className="logo-accent">{config.wordmark[1]}</span></span>
    </span>
  );
}
