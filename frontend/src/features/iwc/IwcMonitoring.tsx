"use client";
import { useMemo, useState } from "react";
import CustomSelect from "@/components/shell/CustomSelect";
import {
  KEY_STATION_MIN_SIMILARITY,
  averageSimilarity,
  iwcBtbSet1,
  iwcBtbSet2,
  iwcExternalProcesses,
  iwcMaterialDiffs,
  iwcPrecautions,
  iwcStations,
  iwcTrainingSessions,
  keyStationRisks,
  ngRate,
} from "@/features/iwc/iwcData";
import { useIwcChecklist } from "@/features/iwc/iwcStore";
import "@/features/morning-meeting/HodDailyPlan.css";

const tabs = [
  { id: "checklist", label: "Checklist" },
  { id: "stations", label: "Stations & SOP" },
  { id: "precautions", label: "Production Precautions" },
  { id: "training", label: "Training" },
  { id: "material", label: "Material Differences" },
] as const;

type TabId = (typeof tabs)[number]["id"];

const sectionOptions = ["All", ...Array.from(new Set(iwcStations.map((station) => station.section)))];

function formatDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString("en-US", { day: "numeric", month: "short", year: "numeric" });
}

function SummaryCard({ label, value, helper }: { label: string; value: string; helper?: string }) {
  return (
    <article className="repair-kpi pic-kpi">
      <div className="repair-kpi-top"><span>{label}</span></div>
      <strong>{value}</strong>
      {helper ? <p>{helper}</p> : null}
    </article>
  );
}

function EmptyRow({ colSpan }: { colSpan: number }) {
  return <tr><td colSpan={colSpan}>No data</td></tr>;
}

export default function IwcMonitoring() {
  const checklist = useIwcChecklist();
  const [activeTab, setActiveTab] = useState<TabId>("checklist");

  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [followerFilter, setFollowerFilter] = useState("All");
  const [query, setQuery] = useState("");

  const [sectionFilter, setSectionFilter] = useState("All");
  const [keyOnly, setKeyOnly] = useState(false);

  const average = averageSimilarity(iwcStations);
  const keyStations = iwcStations.filter((station) => station.keyPosition);
  const risks = keyStationRisks(iwcStations);
  const withoutOperator = iwcStations.filter((station) => !station.operator).length;

  const categoryOptions = useMemo(() => ["All", ...Array.from(new Set(checklist.map((item) => item.category)))], [checklist]);
  const followerOptions = useMemo(() => ["All", ...Array.from(new Set(checklist.map((item) => item.follower)))], [checklist]);

  const filteredChecklist = useMemo(() => {
    const searchTerm = query.trim().toLowerCase();
    return checklist.filter((item) => {
      const matchesQuery = !searchTerm || [item.subject, item.requirement, item.current, item.followPoint, item.follower].join(" ").toLowerCase().includes(searchTerm);
      return matchesQuery
        && (categoryFilter === "All" || item.category === categoryFilter)
        && (statusFilter === "All" || item.status === statusFilter)
        && (followerFilter === "All" || item.follower === followerFilter);
    });
  }, [categoryFilter, checklist, followerFilter, query, statusFilter]);

  const filteredStations = useMemo(() => iwcStations.filter((station) => (
    (sectionFilter === "All" || station.section === sectionFilter) && (!keyOnly || station.keyPosition)
  )), [keyOnly, sectionFilter]);

  return (
    <div className="pic-page">
      <div className="repair-header">
        <div>
          <div className="repair-eyebrow">MONITORING • PIC AREA</div>
          <div className="repair-title-row">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">IWC Launch Monitoring</h1>
          </div>
          <p>Read-only readiness reference for the IWC Limited edition launch (snapshot H-3).</p>
        </div>
      </div>

      <div className="repair-kpis pic-kpis-five">
        <SummaryCard label="Checklist Items" value={String(checklist.length)} helper="Launch readiness items" />
        <SummaryCard label="Stations" value={String(iwcStations.length)} helper="New model stations" />
        <SummaryCard label="Key Stations" value={String(keyStations.length)} helper="POS penting" />
        <SummaryCard label="Avg Similarity" value={`${((average ?? 0) * 100).toFixed(2)}%`} helper="Old versus new station" />
        <SummaryCard label="Key at Risk" value={String(risks.length)} helper="Need staffing or pre-training" />
      </div>

      <div className="mmd-daily-plan">
        <div className="mmd-plan-tabs" role="tablist">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`mmd-plan-tab ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === "checklist" ? (
        <article className="repair-panel wide">
          <div className="repair-card-head">
            <div>
              <h2>Launch Readiness Checklist</h2>
              <p>Resource inventory and follow-up points for IWC Limited edition.</p>
            </div>
          </div>
          <div className="abnormality-filter-row">
            <label className="abnormality-search">
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search checklist..." />
            </label>
            <CustomSelect value={categoryFilter} options={categoryOptions} onChange={setCategoryFilter} ariaLabel="Category filter" />
            <CustomSelect value={statusFilter} options={["All", "Complete", "UnComplete"]} onChange={setStatusFilter} ariaLabel="Status filter" />
            <CustomSelect value={followerFilter} options={followerOptions} onChange={setFollowerFilter} ariaLabel="Follower filter" />
            <button type="button" className="qc-secondary-button abnormality-reset" onClick={() => { setQuery(""); setCategoryFilter("All"); setStatusFilter("All"); setFollowerFilter("All"); }}>Reset</button>
          </div>
          <div className="repair-table-scroll">
            <table className="repair-data-table pic-table">
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Subject</th>
                  <th>Requirement</th>
                  <th>Current Resource</th>
                  <th>Follow Point</th>
                  <th>Deadline</th>
                  <th>Follower</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredChecklist.length === 0 ? <EmptyRow colSpan={8} /> : filteredChecklist.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.category}</strong></td>
                    <td><p className="pic-clamp" style={{ whiteSpace: "pre-line" }}>{item.subject || "-"}</p></td>
                    <td><p className="pic-clamp" style={{ whiteSpace: "pre-line" }}>{item.requirement || "-"}</p></td>
                    <td><p className="pic-clamp" style={{ whiteSpace: "pre-line" }}>{item.current || "-"}</p></td>
                    <td><p className="pic-clamp" style={{ whiteSpace: "pre-line" }}>{item.followPoint || "-"}</p></td>
                    <td>{formatDate(item.deadline)}</td>
                    <td>{item.follower || "-"}</td>
                    <td><span className={`repair-status ${item.status === "Complete" ? "good" : "bad"}`}>{item.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      ) : null}

      {activeTab === "stations" ? (
        <article className="repair-panel wide">
          <div className="repair-card-head">
            <div>
              <h2>Stations & SOP</h2>
              <p>New model stations compared with the previous model SOP.</p>
            </div>
          </div>
          <div className="repair-kpis pic-kpis-five">
            <SummaryCard label="Total Stations" value={String(iwcStations.length)} />
            <SummaryCard label="Key Stations" value={String(keyStations.length)} />
            <SummaryCard label="Avg Similarity" value={`${((average ?? 0) * 100).toFixed(2)}%`} />
            <SummaryCard label="Without Operator" value={String(withoutOperator)} />
            <SummaryCard label="Key at Risk" value={String(risks.length)} />
          </div>
          <div className="abnormality-filter-row">
            <CustomSelect value={sectionFilter} options={sectionOptions} onChange={setSectionFilter} ariaLabel="Section filter" />
            <label style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "var(--muted)", fontSize: 11 }}>
              <input type="checkbox" checked={keyOnly} onChange={(event) => setKeyOnly(event.target.checked)} />
              Key only
            </label>
          </div>
          <div className="repair-table-scroll">
            <table className="repair-data-table pic-table">
              <thead>
                <tr>
                  <th>Section</th>
                  <th>SOP No</th>
                  <th>Process</th>
                  <th>Key</th>
                  <th>Operator</th>
                  <th>Current Station</th>
                  <th>Similarity (%)</th>
                  <th>Certified</th>
                  <th>Remark</th>
                </tr>
              </thead>
              <tbody>
                {filteredStations.length === 0 ? <EmptyRow colSpan={9} /> : filteredStations.map((station) => (
                  <tr key={station.id}>
                    <td>{station.section}</td>
                    <td><strong>{station.no}</strong></td>
                    <td>{station.process}</td>
                    <td>{station.keyPosition ? <span className="repair-status good">Key</span> : "-"}</td>
                    <td>{station.operator ?? "Not assigned"}</td>
                    <td>
                      <strong>{station.oldSop ?? "-"}</strong>
                      <small>{station.oldProcess ?? "-"}</small>
                    </td>
                    <td>
                      <span className={station.keyPosition && station.similarity < KEY_STATION_MIN_SIMILARITY ? "fail-cell" : undefined}>
                        {(station.similarity * 100).toFixed(2)}%
                      </span>
                    </td>
                    <td><span className={`repair-status ${station.certified ? "good" : "bad"}`}>{station.certified ? "Certified" : "No"}</span></td>
                    <td>{station.remark ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="pic-form-hint" style={{ marginTop: 12 }}>
            Similarity = jumlah gerakan operasi yang sama antara stasiun lama dan stasiun model baru / total gerakan operasi stasiun model baru. Key station dengan similarity di bawah {KEY_STATION_MIN_SIMILARITY * 100}% harus atur ulang personel atau training lebih awal.
          </p>
        </article>
      ) : null}

      {activeTab === "precautions" ? (
        <article className="repair-panel wide">
          <div className="repair-card-head">
            <div>
              <h2>Production Precautions</h2>
              <p>Process risks and preventive actions before launch.</p>
            </div>
          </div>
          <div className="repair-table-scroll">
            <table className="repair-data-table pic-table">
              <thead>
                <tr>
                  <th>Process</th>
                  <th>Reason</th>
                  <th>Preventive action</th>
                </tr>
              </thead>
              <tbody>
                {iwcPrecautions.length === 0 ? <EmptyRow colSpan={3} /> : iwcPrecautions.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.process}</strong></td>
                    <td><p className="pic-clamp" style={{ whiteSpace: "pre-line" }}>{item.reason || "-"}</p></td>
                    <td><p className="pic-clamp" style={{ whiteSpace: "pre-line" }}>{item.action || "-"}</p></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      ) : null}

      {activeTab === "training" ? (
        <>
          <div className="repair-charts">
            <article className="repair-panel">
              <div className="repair-card-head">
                <div>
                  <h2>BTB Set 1</h2>
                  <p>Training result per BTB.</p>
                </div>
              </div>
              <div className="repair-table-scroll">
                <table className="repair-data-table pic-table pic-table-slim">
                  <thead><tr><th>BTB</th><th>NG</th><th>OK</th><th>NG Rate</th></tr></thead>
                  <tbody>
                    {iwcBtbSet1.length === 0 ? <EmptyRow colSpan={4} /> : iwcBtbSet1.map((check) => {
                      const rate = ngRate(check);
                      return (
                        <tr key={check.id}>
                          <td>{check.name}</td>
                          <td>{check.ng}</td>
                          <td>{check.ok}</td>
                          <td>{rate === null ? "—" : `${rate.toFixed(2)}%`}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </article>
            <article className="repair-panel">
              <div className="repair-card-head">
                <div>
                  <h2>BTB Set 2</h2>
                  <p>Training result per BTB.</p>
                </div>
              </div>
              <div className="repair-table-scroll">
                <table className="repair-data-table pic-table pic-table-slim">
                  <thead><tr><th>BTB</th><th>NG</th><th>OK</th><th>NG Rate</th></tr></thead>
                  <tbody>
                    {iwcBtbSet2.length === 0 ? <EmptyRow colSpan={4} /> : iwcBtbSet2.map((check) => {
                      const rate = ngRate(check);
                      return (
                        <tr key={check.id}>
                          <td>{check.name}</td>
                          <td>{check.ng}</td>
                          <td>{check.ok}</td>
                          <td>{rate === null ? "—" : `${rate.toFixed(2)}%`}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </article>
          </div>

          <article className="repair-panel wide">
            <div className="repair-card-head">
              <div>
                <h2>Training Sessions</h2>
                <p>Scheduled and completed training for the IWC launch.</p>
              </div>
            </div>
            <div className="repair-table-scroll">
              <table className="repair-data-table pic-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Shift</th>
                    <th>Category</th>
                    <th>Title</th>
                    <th>Trainer</th>
                    <th>Participants</th>
                    <th>Week</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {iwcTrainingSessions.length === 0 ? <EmptyRow colSpan={8} /> : iwcTrainingSessions.map((session) => (
                    <tr key={session.id}>
                      <td>{formatDate(session.date)}</td>
                      <td>{session.shift}</td>
                      <td>{session.category}</td>
                      <td><strong>{session.title}</strong></td>
                      <td>{session.trainer}</td>
                      <td>{session.participants}</td>
                      <td>{session.week}</td>
                      <td><span className={`repair-status ${session.status === "Done" ? "good" : "bad"}`}>{session.status}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>

          <article className="repair-panel wide">
            <div className="repair-card-head">
              <div>
                <h2>External / sorting stations being trained</h2>
                <p>Candidate external and sorting processes.</p>
              </div>
            </div>
            {iwcExternalProcesses.length === 0 ? (
              <div className="abnormality-empty">No data</div>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {iwcExternalProcesses.map((process) => (
                  <span className="pic-factor" key={process}>{process}</span>
                ))}
              </div>
            )}
          </article>
        </>
      ) : null}

      {activeTab === "material" ? (
        <article className="repair-panel wide">
          <div className="repair-card-head">
            <div>
              <h2>Baikal L4 vs Baikal L5</h2>
              <p>Material differences between the previous and new model.</p>
            </div>
          </div>
          <div className="repair-table-scroll">
            <table className="repair-data-table pic-table">
              <thead>
                <tr>
                  <th>Part</th>
                  <th>Code L4</th>
                  <th>Code L5</th>
                  <th>Difference L4</th>
                  <th>Difference L5</th>
                </tr>
              </thead>
              <tbody>
                {iwcMaterialDiffs.length === 0 ? <EmptyRow colSpan={5} /> : iwcMaterialDiffs.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.part}</strong></td>
                    <td>{item.codeL4}</td>
                    <td>{item.codeL5}</td>
                    <td><p className="pic-clamp" style={{ whiteSpace: "pre-line" }}>{item.noteL4 || "-"}</p></td>
                    <td><p className="pic-clamp" style={{ whiteSpace: "pre-line" }}>{item.noteL5 || "-"}</p></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </article>
      ) : null}
    </div>
  );
}
