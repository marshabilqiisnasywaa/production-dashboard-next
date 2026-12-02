"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { filterNavGroups, parentForKey, resolveNavItem } from "@/config/navigation";
import { areaForNavKey, isAreaMonitoringViewer } from "@/config/access";
import { useDisplayMode } from "@/components/providers/DisplayModeProvider";
import { useRole } from "@/components/providers/RoleProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { useLanguage } from "@/components/providers/LanguageProvider";
import { useAuth } from "@/features/auth/AuthProvider";
import { commandGroups } from "@/components/shell/commands";
import { getShellPage } from "@/components/shell/shellPage";
import SidebarNav from "@/components/shell/SidebarNav";
import ShellTopbar from "@/components/shell/ShellTopbar";
import CommandPalette from "@/components/shell/CommandPalette";
import ShellContent from "@/components/shell/ShellContent";
import { RepairPicProvider } from "@/features/pic-repair/RepairPicContext";
import { ServicePicProvider } from "@/features/pic-service/ServicePicContext";
import { QcPicProvider } from "@/features/pic-qc/QcPicContext";
import { CostPicProvider } from "@/features/cost/CostPicContext";
import { SafetyPicProvider } from "@/features/safety/SafetyPicContext";
import PicRepairHome from "@/features/pic-repair/PicRepairHome";
import PicRepairFollowup from "@/features/pic-repair/PicRepairFollowup";
import PicRepairMonitoring from "@/features/pic-repair/PicRepairMonitoring";
import PicAbnormality from "@/features/pic-repair/PicAbnormality";
import PicPlan from "@/features/pic-repair/PicPlan";
import PicServiceHome from "@/features/pic-service/PicServiceHome";
import PicServiceFollowup from "@/features/pic-service/PicServiceFollowup";
import PicServiceAbnormality from "@/features/pic-service/PicServiceAbnormality";
import PicServicePlan from "@/features/pic-service/PicServicePlan";
import { IwcPicProvider } from "@/features/iwc/IwcPicContext";
import PicIwcHome from "@/features/iwc/PicIwcHome";
import PicIwcFollowup from "@/features/iwc/PicIwcFollowup";
import PicIwcAbnormality from "@/features/iwc/PicIwcAbnormality";
import PicIwcPlan from "@/features/iwc/PicIwcPlan";
import IwcMonitoring from "@/features/iwc/IwcMonitoring";
import { E2ePicProvider } from "@/features/e2e-delivery/E2ePicContext";
import PicE2eHome from "@/features/e2e-delivery/PicE2eHome";
import PicE2eFollowup from "@/features/e2e-delivery/PicE2eFollowup";
import PicE2eAbnormality from "@/features/e2e-delivery/PicE2eAbnormality";
import PicE2ePlan from "@/features/e2e-delivery/PicE2ePlan";
import E2eDeliveryMonitoring from "@/features/e2e-delivery/E2eDeliveryMonitoring";
import PicQcHome from "@/features/pic-qc/PicQcHome";
import PicQcFollowup from "@/features/pic-qc/PicQcFollowup";
import PicQcMonitoring from "@/features/pic-qc/PicQcMonitoring";
import SafetyDashboard from "@/features/safety/SafetyDashboard";
import PicQcAbnormality from "@/features/pic-qc/PicQcAbnormality";
import PicQcPlan from "@/features/pic-qc/PicQcPlan";
import { AssemblyPicProvider } from "@/features/pic-assembly/AssemblyPicContext";
import PicAssemblyAbnormality from "@/features/pic-assembly/PicAssemblyAbnormality";
import PicAssemblyFollowup from "@/features/pic-assembly/PicAssemblyFollowup";
import PicAssemblyHome from "@/features/pic-assembly/PicAssemblyHome";
import PicAssemblyMonitoring from "@/features/pic-assembly/PicAssemblyMonitoring";
import PicAssemblyPlan from "@/features/pic-assembly/PicAssemblyPlan";
import PaiRobot from "@/features/morning-meeting/PaiRobot";
import MeetingDashboard from "@/features/morning-meeting/MeetingDashboard";
import PicCostFollowup from "@/features/cost/PicCostFollowup";
import PicSafetyFollowup from "@/features/safety/PicSafetyFollowup";
import HodDailyPlan from "@/features/morning-meeting/HodDailyPlan";
import CostOverview from "@/features/cost/CostOverview";
import CostProductivity from "@/features/cost/CostProductivity";
import CostManpower from "@/features/cost/CostManpower";
import CostBreakdown from "@/features/cost/CostBreakdown";
import CostFinishGood from "@/features/cost/CostFinishGood";
import PicCostAbnormality from "@/features/cost/PicCostAbnormality";
import PicCostPlan from "@/features/cost/PicCostPlan";
import PicSafetyAbnormality from "@/features/safety/PicSafetyAbnormality";
import PicSafetyPlan from "@/features/safety/PicSafetyPlan";
import type { CostNav } from "@/data/costData";
import type { AppLanguage } from "@/components/providers/LanguageProvider";

const oppoLogo = "/assets/oppo-logo-light.png";
const oppoLogoDark = "/assets/oppo-logo-dark.png";
const dashboardHref = "/dashboard";

export default function AppShell({ initialActive = "Dashboard" }: { initialActive?: string }) {
  const router = useRouter();
  const { dark, toggleTheme } = useTheme();
  const { language, setLanguage } = useLanguage();
  const { mode } = useDisplayMode();
  const { user: roleUser, role, picArea } = useRole();
  const { user: sessionUser, activeArea, setActiveArea, logout } = useAuth();
  const navigationUser = sessionUser ?? roleUser;
  const [active, setActive] = useState(initialActive);
  const [sidebarExpanded, setSidebarExpanded] = useState(true);
  const [mobileSidebar, setMobileSidebar] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState("");
  const [commandIndex, setCommandIndex] = useState(0);
  const [costFocus, setCostFocus] = useState<CostNav | undefined>();

  useEffect(() => {
    setActive(initialActive);
  }, [initialActive]);

  useEffect(() => {
    const parent = parentForKey(active);
    if (parent) {
      setOpenMenu(parent.key);
      return;
    }
    setOpenMenu((current) => (current === active ? current : null));
  }, [active]);

  const page = getShellPage(active);
  const brandLogo = dark ? oppoLogoDark : oppoLogo;
  const viewArea = mode === "morning-meeting" ? role === "PIC Area" ? picArea : isAreaMonitoringViewer(role) ? areaForNavKey(active) : null : null;
  const isRepairPicMeeting = viewArea === "repair";
  const isServicePicMeeting = viewArea === "service";
  const isQcPicMeeting = viewArea === "qc";
  const isAssemblyPicMeeting = viewArea === "assembly";
  const isCostPicMeeting = viewArea === "cost";
  const isSafetyPicMeeting = viewArea === "safety";
  const isIwcPicMeeting = viewArea === "iwc";
  const isE2ePicMeeting = viewArea === "e2e";

  useEffect(() => {
    if (role !== "PIC Area") return;
    if (isRepairPicMeeting) {
      if (active !== "meeting-home" && active !== "followup" && active !== "repair-monitor" && active !== "Preassembly" && active !== "Rework" && active !== "Warranty" && active !== "Abnormality" && active !== "Abnormal" && active !== "repair-plan") {
        setActive("meeting-home");
        router.push("/morning-meeting");
      }
    } else if (isServicePicMeeting) {
      if (active !== "meeting-home" && active !== "followup" && !active.startsWith("service-")) {
        setActive("meeting-home");
        router.push("/morning-meeting");
      }
    } else if (isQcPicMeeting) {
      if (active !== "meeting-home" && active !== "followup" && active !== "qc-monitor" && active !== "qc-mon-fqc" && active !== "qc-mon-oqc" && active !== "qc-mon-odm" && active !== "qc-abnormality" && active !== "qc-plan") {
        setActive("meeting-home");
        router.push("/morning-meeting");
      }
    } else if (isAssemblyPicMeeting) {
      if (active !== "meeting-home" && active !== "followup" && active !== "assembly-monitor" && !active.startsWith("assembly-")) {
        setActive("meeting-home");
        router.push("/morning-meeting");
      }
    } else if (isCostPicMeeting) {
      if (active !== "meeting-home" && active !== "followup" && !active.startsWith("cost-") && active !== "cost-area-monitoring") {
        setActive("meeting-home");
        router.push("/morning-meeting");
      }
    } else if (isSafetyPicMeeting) {
      if (active !== "meeting-home" && active !== "followup" && active !== "safety-area-monitoring" && !active.startsWith("safety-")) {
        setActive("meeting-home");
        router.push("/morning-meeting");
      }
    } else if (isIwcPicMeeting) {
      if (active !== "meeting-home" && active !== "followup" && !active.startsWith("iwc-")) {
        setActive("meeting-home");
        router.push("/morning-meeting");
      }
    } else if (isE2ePicMeeting) {
      if (active !== "meeting-home" && active !== "followup" && !active.startsWith("e2e-")) {
        setActive("meeting-home");
        router.push("/morning-meeting");
      }
    } else if (active === "repair-monitor") {
      setActive("Dashboard");
      router.push(dashboardHref);
    }
  }, [role, isRepairPicMeeting, isServicePicMeeting, isQcPicMeeting, isAssemblyPicMeeting, isCostPicMeeting, isSafetyPicMeeting, isIwcPicMeeting, isE2ePicMeeting, active, router]);

  useEffect(() => {
    if (viewArea === "repair" && (active === "repair-monitor" || active === "Preassembly" || active === "Rework" || active === "Warranty")) {
      setOpenMenu("repair-monitor");
    }
  }, [viewArea, active]);
  useEffect(() => {
    if (viewArea === "cost" && (active === "cost-area-monitoring" || active.startsWith("cost-"))) {
      setOpenMenu("cost-area-monitoring");
    }
  }, [viewArea, active]);
  useEffect(() => {
    if (viewArea === "safety" && (active === "safety-area-monitoring" || active.startsWith("safety-"))) {
      setOpenMenu("safety-area-monitoring");
    }
  }, [viewArea, active]);
  const navigationGroups = useMemo(() => filterNavGroups({ user: navigationUser, activeArea }), [navigationUser, activeArea]);
  const visibleCommandTargets = useMemo(() => new Set(navigationGroups.flatMap((group) => group.items.flatMap((item) => [item.key, item.label, ...(item.aliases ?? []), ...(item.children?.flatMap((child) => [child.key, child.label, ...(child.aliases ?? [])]) ?? [])]))), [navigationGroups]);

  const filteredCommandGroups = useMemo(() => commandGroups.map((group) => ({
    ...group,
    items: group.items.flatMap((item) => {
      if (!item.label.toLowerCase().includes(commandQuery.toLowerCase())) return [];
      const resolved = resolveNavItem(item.key ?? item.label);
      if (!resolved) return [item];
      if (visibleCommandTargets.has(resolved.key)) return [item];
      const visible = navigationGroups.flatMap((navGroup) => navGroup.items).find((navItem) => navItem.label === item.label);
      return visible ? [{ ...item, key: visible.key }] : [];
    }),
  })).filter((group) => group.items.length), [commandQuery, navigationGroups, visibleCommandTargets]);
  const filteredCommands = filteredCommandGroups.flatMap((group) => group.items);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "b") {
        event.preventDefault();
        setSidebarExpanded((value) => !value);
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandOpen((value) => !value);
      }
      if (event.key === "Escape") setCommandOpen(false);
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  useEffect(() => {
    if (!commandOpen) return;
    const handleCommandKeys = (event: KeyboardEvent) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setCommandIndex((index) => (index + 1) % Math.max(filteredCommands.length, 1));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setCommandIndex((index) => (index - 1 + Math.max(filteredCommands.length, 1)) % Math.max(filteredCommands.length, 1));
      } else if (event.key === "Enter" && filteredCommands[commandIndex]) {
        event.preventDefault();
        selectMenu(filteredCommands[commandIndex].key ?? filteredCommands[commandIndex].label);
        setCommandOpen(false);
      }
    };
    window.addEventListener("keydown", handleCommandKeys);
    return () => window.removeEventListener("keydown", handleCommandKeys);
  }, [commandOpen, commandIndex, filteredCommands]);

  useEffect(() => setCommandIndex(0), [commandQuery]);

  const selectMenu = (target: string, costNav?: CostNav) => {
    const item = resolveNavItem(target);
    const nextItem = isAreaMonitoringViewer(role) && item?.children?.length ? item.children[0] : item;
    const keepAreaView = isAreaMonitoringViewer(role) && (target.startsWith("cost-") || target.startsWith("safety-")) && (nextItem?.href === "/morning-meeting" || !nextItem);
    if (!keepAreaView) router.push(nextItem ? nextItem.href : dashboardHref);
    setActive(nextItem ? nextItem.key : target);
    setMobileSidebar(false);
    if (nextItem?.href.startsWith("/cost/")) setCostFocus(costNav);
  };

  const selectSubPage = (target: string, costNav?: CostNav) => {
    const item = resolveNavItem(target);
    if (!item) return;
    setActive(item.key);
    if (item.href.startsWith("/cost/")) setCostFocus(costNav);
  };

  const selectLanguage = (nextLanguage: AppLanguage) => {
    setLanguage(nextLanguage);
    setLanguageOpen(false);
  };

  const handleLogout = () => {
    logout();
    router.replace("/login");
  };

  return (
    <div className="canvas">
      <div className={`dashboard-frame ${sidebarExpanded ? "" : "sidebar-collapsed"}`}>
        <SidebarNav
          page={page}
          brandLogo={brandLogo}
          expanded={sidebarExpanded}
          mobileOpen={mobileSidebar}
          groups={navigationGroups}
          openMenu={openMenu}
          onExpand={() => setSidebarExpanded(true)}
          onCloseMobile={() => setMobileSidebar(false)}
          onSelect={selectMenu}
          onToggleMenu={(key) => setOpenMenu((current) => (current === key ? null : key))}
        />
        <main>
          <ShellTopbar
            page={page}
            dark={dark}
            language={language}
            languageOpen={languageOpen}
            mode={mode}
            user={sessionUser ?? roleUser}
            activeArea={activeArea ?? "assembly"}
            onOpenCommand={() => setCommandOpen(true)}
            onSelectActiveArea={setActiveArea}
            onLogout={handleLogout}
            onToggleLanguageMenu={() => setLanguageOpen(!languageOpen)}
            onSelectLanguage={selectLanguage}
            onToggleTheme={toggleTheme}
            onToggleSidebar={() => {
              if (window.innerWidth < 768) setMobileSidebar(true);
              else setSidebarExpanded(!sidebarExpanded);
            }}
            onNavigate={selectMenu}
          />
          {active === "hod-daily-plan" ? (
            <section className="content">
              <HodDailyPlan />
            </section>
          ) : isRepairPicMeeting ? (
            <section className="content repair-content">
              <RepairPicProvider>
                {active === "followup" ? (
                  <PicRepairFollowup />
                ) : active === "Abnormality" || active === "Abnormal" ? (
                  <PicAbnormality />
                ) : active === "repair-plan" ? (
                  <PicPlan />
                ) : active === "Rework" ? (
                  <PicRepairMonitoring area="Rework" />
                ) : active === "Warranty" ? (
                  <PicRepairMonitoring area="Warranty" />
                ) : active === "Preassembly" || active === "repair-monitor" ? (
                  <PicRepairMonitoring area="Preassembly" />
                ) : (
                  <PicRepairHome />
                )}
              </RepairPicProvider>
            </section>
          ) : isServicePicMeeting ? (
            active.startsWith("service-") && active !== "service-abnormality" && active !== "service-plan" ? (
              <ShellContent
                page={getShellPage(active === "service-monitor" ? "service-overview" : active)}
                costFocus={costFocus}
                onNavigate={selectMenu}
                onSubPageNavigate={selectSubPage}
                onQcPageChange={(nextPage) => setActive(nextPage)}
              />
            ) : (
              <section className="content repair-content">
                <ServicePicProvider>
                  {active === "followup" ? (
                    <PicServiceFollowup />
                  ) : active === "service-abnormality" ? (
                    <PicServiceAbnormality />
                  ) : active === "service-plan" ? (
                    <PicServicePlan />
                  ) : (
                    <PicServiceHome />
                  )}
                </ServicePicProvider>
              </section>
            )
          ) : isQcPicMeeting ? (
            <section className="content repair-content">
              <QcPicProvider>
                {active === "followup" ? (
                  <PicQcFollowup />
                ) : active === "qc-abnormality" ? (
                  <PicQcAbnormality />
                ) : active === "qc-plan" ? (
                  <PicQcPlan />
                ) : active === "qc-mon-oqc" ? (
                  <PicQcMonitoring module="OQC" />
                ) : active === "qc-mon-odm" ? (
                  <PicQcMonitoring module="ODM" />
                ) : active === "qc-monitor" || active === "qc-mon-fqc" ? (
                  <PicQcMonitoring module="FQC" />
                ) : (
                  <PicQcHome />
                )}
              </QcPicProvider>
            </section>
          ) : isAssemblyPicMeeting ? (
            <section className="content repair-content">
              <AssemblyPicProvider>
                {active === "followup" ? (
                  <PicAssemblyFollowup />
                ) : active === "assembly-abnormality" ? (
                  <PicAssemblyAbnormality />
                ) : active === "assembly-plan" ? (
                  <PicAssemblyPlan />
                ) : active === "assembly-pack" ? (
                  <PicAssemblyMonitoring module="packaging" />
                ) : active === "assembly-prod" || active === "assembly-monitor" ? (
                  <PicAssemblyMonitoring module="assembly" />
                ) : (
                  <PicAssemblyHome />
                )}
              </AssemblyPicProvider>
            </section>
          ) : isCostPicMeeting ? (
            <section className="content repair-content">
              <CostPicProvider>
              {active === "followup" ? (
                <PicCostFollowup />
              ) : active === "cost-abnormality" ? (
                <PicCostAbnormality />
              ) : active === "cost-daily-plan" ? (
                <PicCostPlan />
              ) : active === "cost-productivity" ? (
                <CostProductivity />
              ) : active === "cost-manpower-hours" ? (
                <CostManpower />
              ) : active === "cost-breakdown" ? (
                <CostBreakdown />
              ) : active === "cost-finish-good" ? (
                <CostFinishGood />
              ) : active === "cost-data-source" ? (
                <MeetingDashboard section="data-source" />
              ) : active === "cost-overview" ? (
                <CostOverview />
              ) : (
                <MeetingDashboard section="overview" />
              )}
              </CostPicProvider>
            </section>
          ) : isSafetyPicMeeting ? (
            <section className="content repair-content">
              <SafetyPicProvider>
              {active === "followup" ? (
                <PicSafetyFollowup />
              ) : active === "safety-monitoring" ? (
                <SafetyDashboard section="safety" onNavigate={selectMenu} />
              ) : active === "safety-isc" ? (
                <SafetyDashboard section="isc" onNavigate={selectMenu} />
              ) : active === "safety-ga-admin" ? (
                <SafetyDashboard section="ga-admin" onNavigate={selectMenu} />
              ) : active === "safety-data-source" ? (
                <SafetyDashboard section="data-source" onNavigate={selectMenu} />
              ) : active === "safety-abnormality" ? (
                <PicSafetyAbnormality />
              ) : active === "safety-daily-plan" ? (
                <PicSafetyPlan />
              ) : (
                <SafetyDashboard section="overview" onNavigate={selectMenu} />
              )}
              </SafetyPicProvider>
            </section>
          ) : isIwcPicMeeting ? (
            <section className="content repair-content">
              <IwcPicProvider>
                {active === "followup" ? <PicIwcFollowup />
                  : active === "iwc-abnormality" ? <PicIwcAbnormality />
                  : active === "iwc-plan" ? <PicIwcPlan />
                  : active === "iwc-monitor" ? <IwcMonitoring />
                  : <PicIwcHome />}
              </IwcPicProvider>
            </section>
          ) : isE2ePicMeeting ? (
            <section className="content repair-content">
              <E2ePicProvider>
                {active === "followup" ? <PicE2eFollowup />
                  : active === "e2e-abnormality" ? <PicE2eAbnormality />
                  : active === "e2e-plan" ? <PicE2ePlan />
                  : active === "e2e-monitor" ? <E2eDeliveryMonitoring />
                  : <PicE2eHome />}
              </E2ePicProvider>
            </section>
          ) : (
            <ShellContent
              page={page}
              costFocus={costFocus}
              onNavigate={selectMenu}
              onSubPageNavigate={selectSubPage}
              onQcPageChange={(nextPage) => setActive(nextPage)}
            />
          )}
        </main>
      </div>
      {commandOpen && (
        <CommandPalette
          groups={filteredCommandGroups}
          commands={filteredCommands}
          query={commandQuery}
          index={commandIndex}
          onQueryChange={setCommandQuery}
          onIndexChange={setCommandIndex}
          onPick={(item) => { selectMenu(item.key ?? item.label); setCommandOpen(false); }}
          onClose={() => setCommandOpen(false)}
        />
      )}
      {mode === "morning-meeting" && <PaiRobot />}
    </div>
  );
}
