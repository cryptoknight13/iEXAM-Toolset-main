import { createContext, useContext, useMemo, type ReactNode } from "react";
import { useParams } from "react-router-dom";
import { type Mode, isMode } from "@/lib/types/modes";

interface ModeContextValue {
  mode: Mode;
}

const ModeContext = createContext<ModeContextValue | undefined>(undefined);

/** Reads the active mode from the URL params (`/:mode/...`). */
export function ModeProvider({ children }: { children: ReactNode }) {
  const params = useParams<{ mode?: string }>();
  const value = useMemo<ModeContextValue>(() => {
    const raw = params.mode ?? "acg";
    return { mode: isMode(raw) ? raw : "acg" };
  }, [params.mode]);
  return <ModeContext.Provider value={value}>{children}</ModeContext.Provider>;
}

export function useMode(): Mode {
  const ctx = useContext(ModeContext);
  if (!ctx) throw new Error("useMode must be used within <ModeProvider>");
  return ctx.mode;
}
