const TICKER_ITEMS = [
  "INTERVIEWS",
  "COLLEGE VIVAS",
  "PRESENTATIONS",
  "MEETINGS",
  "EVERYDAY CONVERSATIONS",
];

function TickerTrack({ hidden = false }: { hidden?: boolean }) {
  return (
    <div
      className="flex shrink-0 items-center gap-6 pr-6 sm:gap-8 sm:pr-8"
      aria-hidden={hidden || undefined}
    >
      {TICKER_ITEMS.map((item) => (
        <span key={item} className="inline-flex items-center gap-6 sm:gap-8">
          <span className="font-display text-xs font-semibold tracking-[0.22em] text-olive uppercase sm:text-sm">
            {item}
          </span>
          <span className="text-sm text-terracotta sm:text-base" aria-hidden="true">
            ✳
          </span>
        </span>
      ))}
    </div>
  );
}

export function SpeakingTicker() {
  return (
    <div
      className="ticker-wrapper relative overflow-hidden border-b border-border-paper bg-bg-secondary/90 py-3.5 select-none"
      aria-label="Speaking situations covered: Interviews, College Vivas, Presentations, Meetings, Everyday Conversations"
    >
      <div className="animate-ticker motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:w-full motion-reduce:gap-y-2">
        <TickerTrack />
        <div className="motion-reduce:hidden flex shrink-0">
          <TickerTrack hidden />
        </div>
      </div>
    </div>
  );
}
