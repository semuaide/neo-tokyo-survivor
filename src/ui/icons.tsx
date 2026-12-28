import type { ReactNode } from "react";
const P: Record<string, ReactNode> = {
  chain: <path d="M13 2 4 14h7l-1 8 10-13h-7z" />,
  orbit: <><circle cx="12" cy="12" r="3" /><ellipse cx="12" cy="12" rx="10" ry="4.5" transform="rotate(-30 12 12)" /><path d="M19 4l2 2-3 3" /></>,
  spread: <><path d="M12 21V4M12 21 5 7M12 21l7-14" /><circle cx="12" cy="3.5" r="1.3" /><circle cx="4.5" cy="6.5" r="1.3" /><circle cx="19.5" cy="6.5" r="1.3" /></>,
  nova: <><circle cx="12" cy="12" r="3" /><circle cx="12" cy="12" r="7" strokeDasharray="3 2.5" /><path d="M12 1v2M12 21v2M1 12h2M21 12h2" /></>,
  magnet: <><path d="M5 3v9a7 7 0 0 0 14 0V3h-4v9a3 3 0 0 1-6 0V3z" /><path d="M5 7h4M15 7h4" /></>,
  shield: <><path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z" /><path d="M12 8v7M8.5 11.5h7" /></>,
  pause: <path d="M8 5v14M16 5v14" />,
  sound: <><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" /></>,
  mute: <><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="m16 9 5 6M21 9l-5 6" /></>,
  book: <><path d="M4 4h6a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H4zM20 4h-6a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h6z" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  close: <path d="M6 6l12 12M18 6 6 18" />,
  back: <path d="M15 5l-7 7 7 7" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  survivor: <><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="2.5" /><path d="M12 1v5M12 18v5M1 12h5M18 12h5" /></>,
  neko: <><path d="M4 20V4l5 4h6l5-4v16a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2z" /><path d="M9 13v1M15 13v1M11 17h2" /></>,
  boss: <><path d="M3 18 2 7l5 4 5-7 5 7 5-4-1 11z" /><path d="M3 21h18" /></>,
  skull: <><path d="M12 3a8 8 0 0 0-5 14v3h10v-3a8 8 0 0 0-5-14z" /><circle cx="9" cy="11" r="1.5" /><circle cx="15" cy="11" r="1.5" /></>,
  core: <><path d="M12 2 21 7v10l-9 5-9-5V7z" /><path d="M12 7l4.5 2.5v5L12 17l-4.5-2.5v-5z" /></>,
  heart: <path d="M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-3 4.5 4.5 0 0 1 8 3c0 6-8 11-8 11z" />,
};
export function Icon({ n, s = 20, w = 2 }: { n: string; s?: number; w?: number }) {
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" aria-hidden>{P[n]}</svg>;
}
