import type { ReactNode } from 'react';

export function AlpineDivider() {
  return (
    <div className="chapter-divider-wrap" aria-hidden="true">
      <svg
        viewBox="0 0 1200 28"
        fill="none"
        className="block h-7 w-full"
        preserveAspectRatio="none"
      >
        <line x1="0" y1="14" x2="564" y2="14" stroke="#282828" strokeWidth="1" />
        <line x1="636" y1="14" x2="1200" y2="14" stroke="#282828" strokeWidth="1" />
        <path
          d="M0 10V18M1200 10V18"
          stroke="#383838"
          strokeWidth="1"
        />
        <path
          d="M578 19L592 7L600 13L608 7L622 19"
          stroke="#464646"
          strokeWidth="1.2"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <circle cx="600" cy="4" r="1.5" fill="#525252" />
      </svg>
    </div>
  );
}

interface RulerFrameProps {
  children: ReactNode;
}

export function RulerFrame({ children }: RulerFrameProps) {
  const tickMarks = [0, 200, 400, 600, 800, 1000, 1200];
  return (
    <div className="ruler-shell">
      <div className="ruler-corner ruler-corner--tl" aria-hidden="true" />
      <div className="ruler-corner ruler-corner--tr" aria-hidden="true" />
      <div className="ruler-corner ruler-corner--bl" aria-hidden="true" />
      <div className="ruler-corner ruler-corner--br" aria-hidden="true" />

      <div className="ruler-ticks-top" aria-hidden="true">
        {tickMarks.map((tick) => (
          <span key={`top-${tick}`} className="flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-px bg-[#383838]" />
          </span>
        ))}
      </div>

      <div className="ruler-ticks-bottom" aria-hidden="true">
        {tickMarks.map((tick) => (
          <span key={`bot-${tick}`} className="flex items-center gap-1.5">
            <span className="inline-block h-1.5 w-px bg-[#383838]" />
          </span>
        ))}
      </div>

      {children}
    </div>
  );
}

interface OrnateClosingFrameProps {
  children: ReactNode;
}

export function OrnateClosingFrame({ children }: OrnateClosingFrameProps) {
  return (
    <div className="closing-frame">
      <div className="closing-frame__inner-border" aria-hidden="true" />
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute top-3 left-3 h-5 w-5 text-[#4a4a4a]"
      >
        <path d="M1 12V1H12" stroke="currentColor" strokeWidth="1" />
        <path d="M5 9V5H9" stroke="currentColor" strokeWidth="1" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute top-3 right-3 h-5 w-5 text-[#4a4a4a]"
      >
        <path d="M23 12V1H12" stroke="currentColor" strokeWidth="1" />
        <path d="M19 9V5H15" stroke="currentColor" strokeWidth="1" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-3 left-3 h-5 w-5 text-[#4a4a4a]"
      >
        <path d="M1 12V23H12" stroke="currentColor" strokeWidth="1" />
        <path d="M5 15V19H9" stroke="currentColor" strokeWidth="1" />
      </svg>
      <svg
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute right-3 bottom-3 h-5 w-5 text-[#4a4a4a]"
      >
        <path d="M23 12V23H12" stroke="currentColor" strokeWidth="1" />
        <path d="M19 15V19H15" stroke="currentColor" strokeWidth="1" />
      </svg>
      <div className="relative z-10">{children}</div>
    </div>
  );
}
