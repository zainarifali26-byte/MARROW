// Inline SVG icons for items and music-box symbols (stroke uses currentColor).
const svg = (body) => `<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false">${body}</svg>`;

export const ICONS = {
  matches: svg('<rect x="8" y="16" width="32" height="20" rx="2"/><path d="M8 22h32"/><path d="M30 14l6-8"/><circle cx="37" cy="5" r="2.5" fill="currentColor"/>'),
  photo: svg('<path d="M9 10h30v28H9z"/><path d="M13 32l7-9 5 6 4-4 6 7"/><circle cx="31" cy="17" r="3"/>'),
  gear: svg('<circle cx="24" cy="24" r="7"/><path d="M24 6v6M24 36v6M6 24h6M36 24h6M11.3 11.3l4.2 4.2M32.5 32.5l4.2 4.2M11.3 36.7l4.2-4.2M32.5 15.5l4.2-4.2"/><circle cx="24" cy="24" r="13"/>'),
  magnifier: svg('<circle cx="20" cy="20" r="11"/><path d="M28 28l12 12"/><path d="M15 17a6 6 0 0 1 5-4"/>'),
  crank: svg('<path d="M10 30h14"/><path d="M24 30V16"/><circle cx="24" cy="12" r="4"/><circle cx="10" cy="30" r="3"/>'),
  key: svg('<circle cx="14" cy="24" r="7"/><path d="M21 24h20M35 24v6M40 24v4"/>'),
  seal: svg('<path d="M24 14v22"/><path d="M24 18c-4-8-16-9-17-1-1 6 6 8 17 4M24 18c4-8 16-9 17-1 1 6-6 8-17 4M24 24c-3 4-12 9-13 4M24 24c3 4 12 9 13 4"/><path d="M22 12l-3-5M26 12l3-5"/>'),
  moth: svg('<path d="M24 14v22"/><path d="M24 18c-4-8-16-9-17-1-1 6 6 8 17 4M24 18c4-8 16-9 17-1 1 6-6 8-17 4M24 24c-3 4-12 9-13 4M24 24c3 4 12 9 13 4"/><path d="M22 12l-3-5M26 12l3-5"/>'),
  crystal: svg('<path d="M24 4l12 14-12 26-12-26z"/><path d="M12 18h24M24 4l-4 14 4 26 4-26z"/>'),
  lens: svg('<circle cx="24" cy="24" r="15"/><circle cx="24" cy="24" r="10"/><path d="M19 19a7 7 0 0 1 6-3"/>'),
  needle: svg('<path d="M10 38L36 12"/><path d="M33 9l6 6-4 2-4-4z"/><path d="M10 38l-2 4 4-2"/>'),
  bookmark: svg('<path d="M15 6h18v36l-9-8-9 8z"/><path d="M19 14h10"/>'),
  bulb: svg('<path d="M18 34h12M20 40h8M24 6a12 12 0 0 0-7 21.8c1.2 1 2 2.4 2 4.2h10c0-1.8.8-3.2 2-4.2A12 12 0 0 0 24 6z"/>'),
  page: svg('<path d="M12 6h18l8 8v28H12z"/><path d="M30 6v8h8M17 22h14M17 28h14M17 34h9"/>'),
  moon: svg('<path d="M30 8a16 16 0 1 0 10 26A13 13 0 0 1 30 8z"/>'),
  star: svg('<path d="M24 6l5 12 13 1-10 8 3 13-11-7-11 7 3-13-10-8 13-1z"/>'),
  eye: svg('<path d="M4 24s7-12 20-12 20 12 20 12-7 12-20 12S4 24 4 24z"/><circle cx="24" cy="24" r="6"/><circle cx="24" cy="24" r="2" fill="currentColor"/>'),
};
