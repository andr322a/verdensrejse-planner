const kr = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });

export const fmtKr = (n: number) => `${kr.format(Math.round(n))} kr.`;
export const fmtNum = (n: number) => kr.format(Math.round(n));

const dateFmt = new Intl.DateTimeFormat('da-DK', { day: 'numeric', month: 'short' });
const dateFmtYear = new Intl.DateTimeFormat('da-DK', { day: 'numeric', month: 'short', year: 'numeric' });

export const fmtDate = (d: Date) => dateFmt.format(d);
export const fmtDateYear = (d: Date) => dateFmtYear.format(d);

export function parseDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(d: Date, days: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + days);
  return r;
}
