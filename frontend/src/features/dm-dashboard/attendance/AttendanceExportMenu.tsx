"use client";
import { useState } from "react";
import * as Popover from "@radix-ui/react-popover";
import { ChevronDown, Download } from "lucide-react";
import { useUiText } from "@/locales/useUiText";
import { ApiError } from "../api";
import { departmentLabel } from "../departments";
import { addHeading, downloadScorecard } from "../scorecard/exportScorecard";
import {
  DateRangePicker,
  type DateRangeValue,
} from "../scorecard/ScorecardFilters";
import { Button } from "../scorecard/ui";
import { jakartaToday } from "../scorecard/useScorecardData";
import "../scorecard/export-menu.css";
import {
  matchesDetail,
  needsDepartments,
  type DetailFilters,
} from "./detailFilter";
import { attendanceSheet } from "./exportAttendance";
import {
  datesBetween,
  fetchAttendance,
  type AttendanceRecord,
  type SessionStat,
} from "./useAttendanceData";
import {
  loadDepartments,
  type DepartmentKey,
} from "./useDepartmentAttendance";

const MAX_DAYS = 366;

export default function AttendanceExportMenu({
  range,
  selectedDate,
  filters,
  ready,
  records,
  sessions,
  departments,
}: {
  range: DateRangeValue;
  selectedDate: string | null;
  filters: DetailFilters;
  ready: boolean;
  records: AttendanceRecord[];
  sessions: SessionStat[];
  departments: Map<string, DepartmentKey>;
}) {
  const { text: uiText, locale } = useUiText();
  const [open, setOpen] = useState(false);
  const [picked, setPicked] = useState(range);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const changeOpen = (next: boolean) => {
    setOpen(next);
    if (!next) return;
    setPicked(
      selectedDate ? { from: selectedDate, to: selectedDate } : range
    );
    setMessage("");
  };

  const heading = () => {
    const all = uiText("Semua");
    const { level, session, status, search, department } = filters;
    const parts = [
      `${uiText("Level")}: ${level === "Semua" ? all : level}`,
      `${uiText("Sesi")}: ${
        session === "Semua sesi" ? all : session.replace("Sesi ", "")
      }`,
      `${uiText("Status")}: ${status === "Semua status" ? all : uiText(status)}`,
    ];
    if (department)
      parts.push(
        `${uiText("Departemen")}: ${uiText(departmentLabel(department))}`
      );
    if (search.trim())
      parts.push(`${uiText("Pencarian")}: ${search.trim()}`);
    parts.push(
      `${uiText("Diekspor pada")}: ${new Date().toLocaleString(locale, {
        timeZone: "Asia/Jakarta",
      })}`
    );
    return [
      `${uiText("Periode")}: ${picked.from} - ${picked.to}`,
      parts.join(" | "),
    ];
  };

  const download = async () => {
    const dates = datesBetween(picked.from, picked.to);
    if (dates.length > MAX_DAYS) {
      setMessage("Rentang maksimal 366 hari.");
      return;
    }
    setBusy(true);
    setMessage("");
    try {
      const loaded = ready && picked.from >= range.from && picked.to <= range.to;
      const source = loaded
        ? { records, sessions }
        : await fetchAttendance(dates);
      const inRange = (date: string) =>
        date >= picked.from && date <= picked.to;
      const candidates = source.records.filter(
        (record) =>
          inRange(record.date) &&
          matchesDetail(
            record,
            { ...filters, search: "", department: null },
            departments
          )
      );

      let lookup = departments;
      if (
        needsDepartments(filters) &&
        candidates.some((record) => !lookup.has(record.id))
      ) {
        const found = await loadDepartments(
          source.sessions.filter(
            (item) =>
              inRange(item.date) &&
              (filters.level === "Semua" || item.level === filters.level) &&
              (filters.session === "Semua sesi" ||
                item.session === filters.session)
          ),
          candidates
        ).catch(() => null);
        if (!found) {
          setMessage("Roster peserta gagal dimuat.");
          return;
        }
        lookup = found;
      }

      const rows = candidates.filter((record) =>
        matchesDetail(record, filters, lookup)
      );
      if (!rows.length) {
        setMessage("Tidak ada data yang cocok dengan filter.");
        return;
      }
      await downloadScorecard(
        [addHeading(attendanceSheet(rows, uiText), heading())],
        `Detail_Presensi_${picked.from}_${picked.to}.xlsx`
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
        <button type="button" className="att-export-trigger">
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
