/** Small inline stroke icons (no icon library dependency). Shapes follow the prototype's icon set. */
const P = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
export const Icon = {
  home: () => <svg viewBox="0 0 24 24" {...P}><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>,
  inbox: () => <svg viewBox="0 0 24 24" {...P}><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></svg>,
  info: () => <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" /></svg>,
  clock: () => <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>,
  list: () => <svg viewBox="0 0 24 24" {...P}><path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01" /></svg>,
  plus: () => <svg viewBox="0 0 24 24" {...P}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M12 12v6M9 15h6" /></svg>,
  check: () => <svg viewBox="0 0 24 24" {...P}><rect x="3" y="3" width="18" height="18" rx="2" /><path d="m8 12 3 3 5-6" /></svg>,
  upload: () => <svg viewBox="0 0 24 24" {...P}><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><path d="m17 8-5-5-5 5M12 3v12" /></svg>,
  book: () => <svg viewBox="0 0 24 24" {...P}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5z" /><path d="M8 7h8M8 11h6" /></svg>,
  send: () => <svg viewBox="0 0 24 24" {...P}><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 12h.01M18 12h.01" /></svg>,
  alert: () => <svg viewBox="0 0 24 24" {...P}><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" /><path d="M12 9v4M12 17h.01" /></svg>,
  users: () => <svg viewBox="0 0 24 24" {...P}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>,
  sliders: () => <svg viewBox="0 0 24 24" {...P}><path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" /></svg>,
  shield: () => <svg viewBox="0 0 24 24" {...P}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M12 8v4M12 16h.01" /></svg>,
  bank: () => <svg viewBox="0 0 24 24" {...P}><path d="M3 10l9-6 9 6M5 10v8M19 10v8M9 10v8M15 10v8M3 20h18" /></svg>,
  cash: () => <svg viewBox="0 0 24 24" {...P}><rect x="2" y="6" width="20" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /></svg>,
  plug: () => <svg viewBox="0 0 24 24" {...P}><path d="M12 22v-5M9 8V2M15 8V2M18 8v4a6 6 0 0 1-12 0V8z" /></svg>,
  doc: () => <svg viewBox="0 0 24 24" {...P}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M8 13h8M8 17h5" /></svg>,
  logout: () => <svg viewBox="0 0 24 24" width="18" height="18" {...P}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>,
  phone: () => <svg viewBox="0 0 24 24" {...P}><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z" /></svg>,
  refresh: () => <svg viewBox="0 0 24 24" {...P}><path d="M21 12a9 9 0 0 1-15.5 6.2L3 16M3 12a9 9 0 0 1 15.5-6.2L21 8M21 3v5h-5M3 21v-5h5" /></svg>,
  archive: () => <svg viewBox="0 0 24 24" {...P}><rect x="2" y="4" width="20" height="5" rx="1" /><path d="M4 9v9a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9M10 13h4" /></svg>,
  down: () => <svg viewBox="0 0 24 24" {...P}><path d="M22 17l-8.5-8.5-5 5L2 7" /><path d="M16 17h6v-6" /></svg>,
  menu: () => <svg viewBox="0 0 24 24" width="18" height="18" {...P}><path d="M4 6h16M4 12h16M4 18h16" /></svg>,
  search: () => <svg viewBox="0 0 24 24" {...P}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>,
  x: () => <svg viewBox="0 0 24 24" {...P}><path d="M18 6 6 18M6 6l12 12" /></svg>,
  sun: () => <svg viewBox="0 0 24 24" {...P}><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>,
  moon: () => <svg viewBox="0 0 24 24" {...P}><path d="M20.5 14.1A8.5 8.5 0 1 1 9.9 3.5a7 7 0 0 0 10.6 10.6z" /></svg>,
  chevronRight: () => <svg viewBox="0 0 24 24" {...P}><path d="m9 6 6 6-6 6" /></svg>,
};

/** WhiteBank mark (the "w" logo in the sidebar). */
export function Mark() {
  return (
    <svg viewBox="0 0 83 47" aria-hidden="true">
      <path d="M24.132 46.8219C10.8247 46.8219 0 35.9567 0 22.5996V7.20781C0 3.22498 3.21295 0 7.18093 0C11.1489 0 14.3619 3.22498 14.3619 7.20781V22.5955C14.3619 28.0034 18.7443 32.4022 24.132 32.4022C29.5198 32.4022 33.9022 28.0034 33.9022 22.5955V19.5641C33.9022 15.5812 37.1152 12.3562 41.0831 12.3562C45.0511 12.3562 48.2641 15.5812 48.2641 19.5641V22.5955C48.2641 35.9526 37.4393 46.8178 24.132 46.8178V46.8219Z" />
      <path d="M58.0384 46.8219C44.7311 46.8219 33.9063 35.9567 33.9063 22.5996V19.5682C33.9063 15.5853 37.1193 12.3604 41.0872 12.3604C45.0552 12.3604 48.2682 15.5853 48.2682 19.5682V22.5996C48.2682 28.0075 52.6506 32.4063 58.0384 32.4063C63.4261 32.4063 67.8085 28.0075 67.8085 22.5996V14.4197H58.2353C54.2673 14.4197 51.0544 11.1948 51.0544 7.21193C51.0544 3.2291 54.2714 0 58.2353 0H82.1704V22.5955C82.1704 35.9526 71.3456 46.8178 58.0384 46.8178V46.8219Z" />
    </svg>
  );
}
