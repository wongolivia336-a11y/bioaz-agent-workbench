/* 任务入口与专家介绍共用的双色线图。图形只表达任务类型。 */
export type RoleMotifKind = "dmpk-quotation" | "tumor-report" | "tumor-quotation" | "qa-review" | "bioaz-helper" | "file-assistant";

const paper = "var(--bioaz-surface)";
const mist = "var(--bioaz-brand-soft)";
const tint = "var(--bioaz-brand-tint)";
const blue = "var(--bioaz-brand-primary)";

const motifs: Record<RoleMotifKind, JSX.Element> = {
  "bioaz-helper": (
    <>
      <path d="m5 41 20 9 40-14-24-9Z" stroke="none" fill={mist} />
      <path d="M36 16v8H15v9m21-9h21v9m-21-9v9" stroke={blue} />
      {[15, 36, 57].map((x) => (
        <g key={x} transform={`translate(${x} 38)`}>
          <rect x="-7" y="-5" width="14" height="11" rx="2" fill={tint} />
          <rect x="-7" y="-7" width="14" height="10" rx="2" fill={paper} />
          <path d="M-3-2h6" stroke={blue} />
        </g>
      ))}
      <path d="M26 9 36 4l10 5v5l-10 5-10-5Z" fill={blue} />
      <path d="m26 9 10 5 10-5-10-5Z" fill={tint} />
      <path d="M36 14v5" />
    </>
  ),
  "file-assistant": (
    <>
      <path d="M4 45 37 54l31-9-25-7Z" stroke="none" fill={mist} />
      <path d="M10 44 7 13h18l6 6h28v25Z" fill={tint} />
      <path d="M14 39 15 9l31-2 5 6-1 25Z" fill={paper} />
      <path d="M23 37 21 11l33 2-1 28Z" fill={mist} />
      <path d="m10 44 5-22h47l-5 22Z" fill={paper} />
      <path d="M21 28h12m-13 4h8" stroke={blue} />
      <circle cx="49" cy="37" r="9" fill={tint} />
      <circle cx="49" cy="37" r="6" fill={paper} stroke={blue} />
      <path d="m57 42 7 6q2 3-2 4l-8-8Z" fill={blue} />
    </>
  ),
  "dmpk-quotation": (
    <>
      {/* 三支带刻度的样品管，前排标签留白 */}
      <path d="M5 43 44 55 67 43 28 32Z" stroke="none" fill={mist} />
      <path d="M12 39v-9l38 10v10Z" fill={tint} />
      <path d="m50 40 11-6v10l-11 6Z" fill={blue} />
      <path d="m12 30 11-6 38 10-11 6Z" fill={paper} />
      {[0, 1, 2].map((n) => (
        <g key={n} transform={`translate(${16 + n * 13} ${4 + n * 3.5})`}>
          <path d="M1 5v22c0 3 10 3 10 0V5Z" fill={paper} />
          <path d={`M2 ${15 - n * 2}v${12 + n * 2}q4 2 8 0V${15 - n * 2}Z`} fill={n === 1 ? tint : blue} stroke="none" />
          <path d="M8 10h3m-2 3h2M8 16h3" strokeWidth="1" />
          <path d="M4 11v14" stroke={paper} opacity=".75" />
          <path d="M0 2c0-2.6 12-2.6 12 0v4C12 9 0 9 0 6Z" fill={tint} />
          <ellipse cx="6" cy="2" rx="6" ry="1.8" fill={mist} />
        </g>
      ))}
      <path d="m17 36 9 2.4" stroke={paper} strokeWidth="2" />
    </>
  ),
  "tumor-report": (
    <>
      {/* 两层报告页和一条趋势线 */}
      <path d="M5 43 42 54 65 43 31 34Z" fill={mist} stroke="none" />
      <path d="m9 14 30-8 13 36-30 9Z" fill={tint} />
      <path d="m14 10 32-4 5 40-32 4Z" fill={mist} />
      <path d="M23 4h26l10 10v34H23Z" fill={paper} />
      <path d="M49 4v10h10" fill={tint} />
      <path d="M29 11h10M29 15h6" />
      <path d="M29 31 36 25 42 28 52 19v16H29Z" fill={mist} stroke="none" />
      <path d="m29 31 7-6 6 3 10-9" stroke={blue} strokeWidth="1.8" />
      <circle cx="42" cy="28" r="2" stroke="none" fill={blue} />
      <path d="M29 35h24m-24 5h15m4 0h5" stroke={tint} />
    </>
  ),
  "tumor-quotation": (
    <>
      {/* 观察皿内的细胞与价签 */}
      <ellipse cx="34" cy="43" rx="29" ry="10" fill={mist} stroke="none" />
      <path d="M5 26v10a27 11 0 0 0 54 0V26" fill={tint} />
      <ellipse cx="32" cy="26" rx="27" ry="11.5" fill={paper} />
      <ellipse cx="32" cy="27" rx="22" ry="7.5" fill={mist} stroke={tint} />
      <path d="M10 35v3m4-1v3m4-1v3" stroke={paper} />
      <g stroke={blue}>
        <circle cx="19" cy="25" r="3.5" fill={tint} />
        <circle cx="30" cy="21" r="6.8" fill={mist} />
        <ellipse cx="31" cy="21" rx="2.7" ry="2.3" fill={blue} />
        <circle cx="30" cy="31" r="1.7" fill={blue} />
        <circle cx="42" cy="28" r="3.8" fill={tint} />
        <circle cx="45" cy="12" r="4.2" fill={paper} />
        <circle cx="34" cy="7" r="1.3" fill={tint} />
      </g>
      <path d="m44 42 12-12h10v10L54 52Z" fill={paper} />
      <circle cx="61" cy="35" r="1.5" fill={blue} stroke={blue} />
      <path d="m51 41 4 4m-1-7 4 4" stroke={blue} />
    </>
  ),
  "qa-review": (
    <>
      {/* 清单与复核镜 */}
      <ellipse cx="35" cy="48" rx="30" ry="5" fill={mist} stroke="none" />
      <rect x="10" y="7" width="36" height="42" rx="3" fill={tint} />
      <rect x="14" y="11" width="28" height="34" rx="1" fill={paper} />
      <path d="M20 6h5a3 3 0 0 1 6 0h5v6H20Z" fill={mist} />
      <path d="m18 20 2 2 3-4m-5 11 2 2 3-4m-5 11 2 2 3-4" stroke={blue} />
      <path d="M27 20h10m-10 9h8m-8 9h5" stroke={tint} />
      <path d="m54 38 10 10q2 2-1 4-2 1-4-1l-9-10Z" fill={blue} />
      <circle cx="46" cy="31" r="13" fill={paper} />
      <circle cx="46" cy="31" r="10" fill={mist} stroke={tint} />
      <path d="m41 31 3.5 3.5 7-7.5" stroke={blue} strokeWidth="2.2" />
    </>
  ),
};

export function RoleMotif({ kind }: { kind: string }) {
  const motif = motifs[kind as RoleMotifKind];
  if (!motif) return null;
  return (
    <svg className="roleMotif" viewBox="0 0 72 56" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      {motif}
    </svg>
  );
}
