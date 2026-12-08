import type { AttendanceRecord } from "./useAttendanceData";
import type { DepartmentKey } from "./useDepartmentAttendance";

export type DetailFilters = {
  level: string;
  session: string;
  status: string;
  search: string;
  department: DepartmentKey | null;
};

const DEPARTMENT_NAMES = ["prod", "pe", "me", "qc", "lainnya"];

export function needsDepartments({ search, department }: DetailFilters) {
  const q = search.trim().toLowerCase();
  return (
    department !== null ||
    (q !== "" && DEPARTMENT_NAMES.some((name) => name.includes(q)))
  );
}

export function matchesDetail(
  record: AttendanceRecord,
  { level, session, status, search, department }: DetailFilters,
  departments: Map<string, DepartmentKey>
) {
  const rowDepartment = departments.get(record.id) ?? "Lainnya";
  const q = search.trim().toLowerCase();
  return (
    (level === "Semua" || record.level === level) &&
    (session === "Semua sesi" || record.session === session) &&
    (status === "Semua status" || record.status === status) &&
    (department === null || rowDepartment === department) &&
    (!q ||
      [
        record.name,
        record.role,
        record.level,
        record.session,
        record.date,
        rowDepartment,
      ].some((value) => value.toLowerCase().includes(q)))
  );
}
