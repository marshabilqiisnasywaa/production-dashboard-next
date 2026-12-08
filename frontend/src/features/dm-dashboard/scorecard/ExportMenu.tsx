"use client";
import { useContext, useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { ChevronDown, Download } from "lucide-react";
import { useUiText } from "@/locales/useUiText";
import { ApiError, publicApi } from "../api";
import { DIMS } from "../admin/sqdip/sqdipModel";
import { matchesQuery } from "./components";
import type { LeaderScore, ScoreTab } from "./data";
import {
  addHeading,
  downloadScorecard,
  papercardSheet,
  sqdipSheet,
  standupSheet,
} from "./exportScorecard";
import {
  DateRangePicker,
  FilterPortalContext,
  type DateRangeValue,
} from "./ScorecardFilters";
import { scopeDetails, type ScorecardData } from "./scopeDetails";
import { Button } from "./ui";
import {
  jakartaToday,
  toPapercardRows,
  toSqdipRows,
  toStandupRows,
} from "./useScorecardData";
import "./export-menu.css";

export default function ExportMenu({
  tab,
  range,
  data,
  workshop,
  dm,
  leader,
  query,
}: {
  tab: ScoreTab;
  range: DateRangeValue;
  data: ScorecardData;
  workshop: string;
  dm: string;
  leader?: LeaderScore;
  query: string;
}) {
  const { text: uiText, locale } = useUiText();
  const container = useContext(FilterPortalContext);
  const [open, setOpen] = useState(false);
  const [everything, setEverything] = useState(false);
  const [picked, setPicked] = useState(range);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const all = uiText("Semua");
  const search = everything || tab === "SQDIP" ? query.trim() : "";
  const searchNote = search ? [`${uiText("Pencarian SQDIP")}: ${search}`] : [];
  const filters = [
    `${uiText("Workshop")}: ${workshop === "Semua" ? all : workshop}`,
    `${uiText("DM")}: ${dm === "Semua" ? all : dm}`,
    `${uiText("Leader")}: ${leader?.leader ?? all}`,
  ];

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    setEverything(false);
    setPicked(range);
    setMessage("");
  };

  const download = async () => {
    setBusy(true);
    setMessage("");
    try {
      let source = data;
      if (picked.from !== range.from || picked.to !== range.to) {
        const report = await publicApi.scorecardReport(picked);
        source = { lines: report.entries, detailLines: report.details };
      }
      const match =
        leader &&
        (source.lines.find((line) => line.key === leader.key) ??
          source.lines.find(
            (line) =>
              line.info.leaderName === leader.leader &&
              line.info.lineCode === leader.line
          ));
      const scoped =
        leader && !match
          ? []
          : scopeDetails(source, workshop, dm, match?.key ?? null);
      const names: ScoreTab[] = everything
        ? ["Papercard", "Standup Meeting", "SQDIP"]
        : [tab];
      const parts = names.map((name) => {
        if (name === "Papercard") {
          const rows = toPapercardRows(scoped);
          return {
            count: rows.length,
            sheet: papercardSheet(rows, uiText),
            note: [],
          };
        }
        if (name === "Standup Meeting") {
          const rows = toStandupRows(scoped);
          return {
            count: rows.length,
            sheet: standupSheet(rows, uiText),
            note: [],
          };
        }
        const rows = toSqdipRows(scoped).filter((row) =>
          matchesQuery(query, row.line, row.leader)
        );
        const percent = DIMS.map((dim) => dim.kind === "pct");
        return {
          count: rows.length,
          sheet: sqdipSheet(rows, percent, uiText),
          note: searchNote,
        };
      });
      if (parts.every((part) => part.count === 0)) {
        setMessage("Tidak ada data pada rentang ini.");
        return;
      }
      const period = `${uiText("Periode")}: ${picked.from} - ${picked.to}`;
      const stamp = `${uiText("Diekspor pada")}: ${new Date().toLocaleString(
        locale,
        { timeZone: "Asia/Jakarta" }
      )}`;
      await downloadScorecard(
        parts.map((part) =>
          addHeading(part.sheet, [
            period,
            [...filters, ...part.note, stamp].join(" | "),
          ])
        ),
        `Scorecard_${everything ? "Lengkap" : tab.split(" ")[0]}_${
          picked.from
        }_${picked.to}.xlsx`
      );
      setOpen(false);
    } catch (error) {
      setMessage(
        error instanceof ApiError
          ? error.message
          : "File Excel gagal dibuat. Coba lagi."
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <Popover.Root open={open} onOpenChange={changeOpen}>
      <Popover.Trigger asChild>
        <button type="button" className="scorecard-export-trigger">
          <Download size={14} aria-hidden="true" />
          {uiText("Ekspor Excel")}
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal container={container}>
        <Popover.Content
          align="end"
          sideOffset={8}
          collisionPadding={12}
          aria-label={uiText("Ekspor Excel")}
          className="dmf-panel scorecard-export-panel"
        >
          <fieldset>
            <legend>{uiText("Isi file")}</legend>
            <label>
              <input
                type="radio"
                name="scorecard-export"
                checked={!everything}
                onChange={() => setEverything(false)}
              />
              {uiText("Tab ini saja")} ({tab})
            </label>
            <label>
              <input
                type="radio"
                name="scorecard-export"
                checked={everything}
                onChange={() => setEverything(true)}
              />
              {uiText("Semua tab")} (Papercard, Standup Meeting, SQDIP)
            </label>
          </fieldset>
          <div className="scorecard-export-field">
            <span>{uiText("Rentang tanggal")}</span>
            <DateRangePicker
              value={picked}
              onChange={(next) => {
                setPicked(next);
                setMessage("");
              }}
              maxDate={jakartaToday()}
            />
          </div>
          {/* <p className="scorecard-export-note">
            {[...filters, ...searchNote].join(" · ")}
          </p> */}
          {message && (
            <p role="alert" className="text-xs text-danger">
              {uiText(message)}
            </p>
          )}
          <Button
            className="scorecard-export-submit min-h-11 w-full"
            disabled={busy}
            onClick={download}
          >
            <Download size={16} aria-hidden="true" />
            {uiText(busy ? "Menyiapkan file..." : "Unduh")}
          </Button>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
