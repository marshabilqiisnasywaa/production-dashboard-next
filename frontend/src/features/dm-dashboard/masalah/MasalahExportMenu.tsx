"use client";
import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { ChevronDown, Download } from "lucide-react";
import { useUiText } from "@/locales/useUiText";
import { ApiError, publicApi } from "../api";
import { addHeading, downloadScorecard } from "../scorecard/exportScorecard";
import {
  DateRangePicker,
  type DateRangeValue,
} from "../scorecard/ScorecardFilters";
import { Button } from "../scorecard/ui";
import { jakartaToday } from "../scorecard/useScorecardData";
import "../scorecard/export-menu.css";
import {
  matchesMeetingTable,
  matchesPaperTable,
  toMeetingRows,
  toPaperRows,
  type MeetingFilter,
  type MeetingTableFilter,
  type PaperTableFilter,
} from "./detailRows";
import {
  describeMeetingTable,
  describePaperTable,
  meetingSheet,
  paperSheet,
} from "./exportMasalah";

export default function MasalahExportMenu({
  tab,
  range,
  paperFilter,
  meetingFilter,
  paperLabel,
  paperTable,
  meetingTable,
}: {
  tab: "papercard" | "meeting";
  range: DateRangeValue;
  paperFilter: string | null;
  meetingFilter: MeetingFilter;
  paperLabel: (name: string) => string;
  paperTable: PaperTableFilter;
  meetingTable: MeetingTableFilter;
}) {
  const { text: uiText, locale } = useUiText();
  const [open, setOpen] = useState(false);
  const [everything, setEverything] = useState(false);
  const [picked, setPicked] = useState(range);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const tabName = uiText(
    tab === "papercard" ? "Masalah Papercard" : "Masalah DM"
  );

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
      const report = await publicApi.problemsReport(picked);
      const parts = [];
      if (everything || tab === "papercard") {
        const rows = toPaperRows(
          report.papercard ?? [],
          paperFilter,
          paperLabel
        ).filter((row) => matchesPaperTable(row, paperTable));
        parts.push({
          count: rows.length,
          sheet: paperSheet(rows, uiText),
          filters: [
            ...(paperFilter ? [paperLabel(paperFilter)] : []),
            ...describePaperTable(paperTable, paperLabel, uiText),
          ],
        });
      }
      if (everything || tab === "meeting") {
        const rows = toMeetingRows(
          report.meeting ?? [],
          report.abnormalCategories ?? [],
          meetingFilter,
          new Date()
        ).filter((row) => matchesMeetingTable(row, meetingTable));
        parts.push({
          count: rows.length,
          sheet: meetingSheet(rows, uiText),
          filters: [
            ...(meetingFilter
              ? [
                  [meetingFilter.code1, meetingFilter.subKey]
                    .filter(Boolean)
                    .join(" › "),
                ]
              : []),
            ...describeMeetingTable(meetingTable, uiText),
          ],
        });
      }
      if (parts.every((part) => part.count === 0)) {
        setMessage(
          parts.some((part) => part.filters.length)
            ? "Tidak ada data yang cocok dengan filter."
            : "Tidak ada data pada rentang ini."
        );
        return;
      }

      const period = `${uiText("Periode")}: ${picked.from} - ${picked.to}`;
      const stamp = `${uiText("Diekspor pada")}: ${new Date().toLocaleString(
        locale,
        { timeZone: "Asia/Jakarta" }
      )}`;
      const name = everything
        ? "Lengkap"
        : tab === "papercard"
          ? "Papercard"
          : "DM";
      await downloadScorecard(
        parts.map((part) =>
          addHeading(part.sheet, [
            period,
            `${uiText("Filter")}: ${
              part.filters.join(", ") || uiText("Semua")
            } | ${stamp}`,
          ])
        ),
        `Tracking_Abnormal_${name}_${picked.from}_${picked.to}.xlsx`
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
        <button type="button" className="msl-export-trigger">
          <Download size={14} aria-hidden="true" />
          {uiText("Ekspor Excel")}
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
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
                name="masalah-export"
                checked={!everything}
                onChange={() => setEverything(false)}
              />
              {uiText("Tab ini saja")} ({tabName})
            </label>
            <label>
              <input
                type="radio"
                name="masalah-export"
                checked={everything}
                onChange={() => setEverything(true)}
              />
              {uiText("Semua tab")} ({uiText("Masalah Papercard")},{" "}
              {uiText("Masalah DM")})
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
