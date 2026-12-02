"use client";
import { useUiText } from "@/locales/useUiText";


import {
  IconAlert,
  IconClipboardCheck,
  IconDashboard,
  IconGauge,
  IconHistory,
  IconPulse,
  IconUsers,
} from "@/components/ui/icons";
import { Sidebar, type SidebarSection } from "@/components/ui/Sidebar";
import { SUPERVISOR_ROUTES } from "../routes";

interface SupervisorSidebarProps {
  pendingApprovalsCount: number;
  escalationCount: number;
  canHostWorkshopMeeting: boolean;
}

export function SupervisorSidebar({
  pendingApprovalsCount,
  escalationCount,
  canHostWorkshopMeeting,
}: SupervisorSidebarProps) {
  const { text: uiText } = useUiText();
  const sections: SidebarSection[] = [
    {
      items: [
        {
          label: "Dashboard",
          href: SUPERVISOR_ROUTES.dashboard,
          icon: <IconDashboard />,
          exact: true,
        },
      ],
    },
    {
      title: "Pre Management",
      items: [
        {
          label: "Persetujuan Checklist",
          href: SUPERVISOR_ROUTES.approvals,
          icon: <IconClipboardCheck />,
          badge: pendingApprovalsCount,
        },
      ],
    },
    {
      title: "Monitoring",
      items: [
        {
          label: "Monitoring Lini",
          href: SUPERVISOR_ROUTES.lines,
          icon: <IconPulse />,
        },
      ],
    },
    ...(canHostWorkshopMeeting
      ? [
          {
            title: "Post Management",
            items: [
              {
                label: "Workshop Meeting",
                href: SUPERVISOR_ROUTES.workshopMeeting,
                icon: <IconUsers />,
              },
            ],
          },
        ]
      : []),
    {
      // title: "Post Management",
      items: [
        // {
        //   label: "Masalah Saya",
        //   href: SUPERVISOR_ROUTES.myProblems,
        //   icon: <IconClipboardCheck />,
        // },
        {
          label: "Eskalasi",
          href: SUPERVISOR_ROUTES.escalations,
          icon: <IconAlert />,
          badge: escalationCount,
        },
        {
          label: "5Why & PDCA",
          href: SUPERVISOR_ROUTES.fiveWhy,
          icon: <IconPulse />,
        },
      ],
    },
    {
      title: "History",
      items: [
        {
          label: "Riwayat Checklist",
          href: SUPERVISOR_ROUTES.history,
          icon: <IconHistory />,
        },
      ],
    },
  ];

  return (
    <Sidebar
      brand={
        <>
          <span className="dml-logo">
            <img src="/assets/Logo-DM.png" alt="DM" />
          </span>
          <strong>{uiText("DM Digital")}</strong>
        </>
      }
      sections={sections}
    />
  );
}

export default SupervisorSidebar;
