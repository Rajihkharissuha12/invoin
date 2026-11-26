import { CheckCircle2, Send, FileEdit, AlertTriangle } from "lucide-react";
import type { EffectiveStatus } from "@/lib/data/types";

const map: Record<EffectiveStatus, {
  label: string;
  Icon: typeof CheckCircle2;
  classes: string;
}> = {
  draft: {
    label: "Draft",
    Icon: FileEdit,
    classes: "bg-paper-2 text-ink-3 border-line",
  },
  sent: {
    label: "Terkirim",
    Icon: Send,
    classes: "border-accent/30 bg-accent/10 text-accent",
  },
  overdue: {
    label: "Jatuh tempo",
    Icon: AlertTriangle,
    classes: "border-danger/30 bg-danger/10 text-danger",
  },
  paid: {
    label: "Lunas",
    Icon: CheckCircle2,
    classes: "border-success/30 bg-success/10 text-success",
  },
};

export default function StatusChip({
  status,
  size = "sm",
}: {
  status: EffectiveStatus;
  size?: "sm" | "xs";
}) {
  const { label, Icon, classes } = map[status];
  const height = size === "xs" ? "h-5 px-1.5 text-[10.5px]" : "h-6 px-2 text-[11px]";
  const icon = size === "xs" ? "h-2.5 w-2.5" : "h-3 w-3";
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border font-medium ${classes} ${height}`}
    >
      <Icon className={icon} strokeWidth={2} />
      {label}
    </span>
  );
}
