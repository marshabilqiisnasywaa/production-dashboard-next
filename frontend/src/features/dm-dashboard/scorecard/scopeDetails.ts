import { dmDetailLines } from "./detailScope";
import { dmNameOf, type ScorecardLine } from "./useScorecardData";

export type ScorecardData = {
  lines: ScorecardLine[];
  detailLines: ScorecardLine[];
};

export function scopeDetails(
  { lines, detailLines }: ScorecardData,
  workshop: string,
  dm: string,
  leaderKey: string | null
): ScorecardLine[] {
  const inWorkshop = (line: ScorecardLine) =>
    workshop === "Semua" || line.info.workshopName === workshop;
  const workshopKeys = new Set(lines.filter(inWorkshop).map((line) => line.key));
  const details = detailLines.filter(
    (line) =>
      inWorkshop(line) ||
      Boolean(line.archiveKey && workshopKeys.has(line.archiveKey))
  );
  if (leaderKey)
    return details.filter(
      (line) =>
        line.scope !== "dm" && (line.archiveKey ?? line.key) === leaderKey
    );
  return dmDetailLines(
    details.filter(
      (line) =>
        dm === "Semua" ||
        (line.archiveKey
          ? lines.find((entry) => entry.key === line.archiveKey)?.info.dmName ===
            dm
          : dmNameOf(line) === dm)
    ),
    lines
  );
}
