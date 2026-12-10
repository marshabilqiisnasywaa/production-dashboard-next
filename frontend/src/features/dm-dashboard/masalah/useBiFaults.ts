import { useEffect, useState } from "react";
import { publicApi, type DmBiSyncStatus } from "../api";
import { toBiRows, type BiRow } from "./biRows";

export type BiState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; rows: BiRow[]; sync: DmBiSyncStatus | null };

export function useBiFaults(range: { from: string; to: string }, attempt: number) {
  const [state, setState] = useState<BiState>({ kind: "loading" });

  useEffect(() => {
    if (!range.from || !range.to) return;
    let cancelled = false;
    setState({ kind: "loading" });

    publicApi
      .biFaults({ from: range.from, to: range.to })
      .then((data) => {
        if (!cancelled)
          setState({
            kind: "ready",
            rows: toBiRows(data.items ?? []),
            sync: data.sync ?? null,
          });
      })
      .catch((error: unknown) => {
        if (!cancelled)
          setState({
            kind: "error",
            message: error instanceof Error ? error.message : "Terjadi kesalahan.",
          });
      });
    return () => {
      cancelled = true;
    };
  }, [range.from, range.to, attempt]);

  return state;
}
