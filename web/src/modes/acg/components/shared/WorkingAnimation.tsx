import { useEffect, useState } from "react";

interface Props {
  title: string;
  phrases: string[];
  /** ms per phrase rotation */
  interval?: number;
  /** Smaller variant — for tighter contexts. */
  compact?: boolean;
}

/**
 * Glamorous "we are doing work" animation: spinning gradient ring,
 * pulsing core, rotating status phrases, shimmering progress bar.
 * Use during long async waits (option generation, final compute).
 */
export function WorkingAnimation({
  title,
  phrases,
  interval = 2200,
  compact = false,
}: Props) {
  const [idx, setIdx] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (phrases.length <= 1) return;
    const id = setInterval(() => {
      setIdx((i) => (i + 1) % phrases.length);
    }, interval);
    return () => clearInterval(id);
  }, [phrases.length, interval]);

  useEffect(() => {
    const t0 = Date.now();
    const id = setInterval(() => setElapsed(Date.now() - t0), 1000);
    return () => clearInterval(id);
  }, []);

  const seconds = Math.floor(elapsed / 1000);

  const containerCls = compact
    ? "rounded-lg border bg-card p-3 flex flex-row items-center gap-4"
    : "rounded-lg border bg-card p-6 flex flex-col items-center gap-5";
  const ringCls = compact ? "relative h-10 w-10 shrink-0" : "relative h-20 w-20";
  const textWrapCls = compact
    ? "flex flex-col gap-1 text-left flex-1 min-w-0"
    : "flex flex-col items-center gap-2 text-center";
  const titleCls = compact ? "text-sm font-semibold" : "text-base font-semibold";
  const barWrapCls = compact
    ? "w-full max-w-xs h-1 overflow-hidden rounded-full bg-muted"
    : "w-full max-w-md h-1.5 overflow-hidden rounded-full bg-muted";

  return (
    <section className={containerCls}>
      {/* Spinning gradient ring with pulsing core */}
      <div className={ringCls}>
        <div
          className="absolute inset-0 rounded-full opacity-90 animate-spin"
          style={{
            background:
              "conic-gradient(from 0deg, hsl(var(--primary)) 0%, transparent 60%, hsl(var(--primary)) 100%)",
            animationDuration: "1.8s",
          }}
        />
        <div className="absolute inset-1 rounded-full bg-card" />
        <div
          className="absolute inset-3 rounded-full bg-primary/20 animate-ping"
          style={{ animationDuration: "1.6s" }}
        />
        <div className="absolute inset-5 rounded-full bg-primary/80 animate-pulse" />
      </div>

      <div className={textWrapCls}>
        <h3 className={titleCls}>{title}</h3>
        <p
          key={idx}
          className="text-sm text-muted-foreground transition-opacity duration-500 animate-[fadeInUp_0.5s_ease-out] truncate"
        >
          {phrases[idx] ?? phrases[0]}
        </p>
      </div>

      {/* Shimmer / indeterminate progress bar */}
      <div className={barWrapCls}>
        <div
          className="h-full rounded-full"
          style={{
            width: "40%",
            background:
              "linear-gradient(90deg, transparent, hsl(var(--primary)) 50%, transparent)",
            animation: "shimmerSlide 1.6s linear infinite",
          }}
        />
      </div>

      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <BouncingDots />
        <span className="tabular-nums">{seconds}s elapsed</span>
      </div>
    </section>
  );
}

function BouncingDots() {
  return (
    <span className="inline-flex gap-1">
      <span
        className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce"
        style={{ animationDelay: "0ms" }}
      />
      <span
        className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce"
        style={{ animationDelay: "150ms" }}
      />
      <span
        className="h-1.5 w-1.5 rounded-full bg-primary animate-bounce"
        style={{ animationDelay: "300ms" }}
      />
    </span>
  );
}
