import Link from "next/link";
import { FileText, Loader2, CheckCircle, XCircle } from "lucide-react";

interface Report {
  id: string;
  title: string;
  queryType: string;
  queryInput: string;
  status: string;
  createdAt: Date;
}

interface ReportCardProps {
  report: Report;
}

interface StatusEntry {
  icon: typeof FileText;
  label: string;
  color: string;
}

const COMPLETE_STATUS: StatusEntry = {
  icon: CheckCircle,
  label: "Complete",
  color: "text-success",
};

const STATUS_CONFIG: Record<string, StatusEntry> = {
  generating: {
    icon: Loader2,
    label: "Generating…",
    color: "text-warning",
  },
  complete: COMPLETE_STATUS,
  failed: {
    icon: XCircle,
    label: "Failed",
    color: "text-destructive",
  },
};

const QUERY_TYPE_LABELS: Record<string, string> = {
  condition: "Condition",
  drug_alternative: "Drug & natural remedies",
  custom: "Custom",
};

export function ReportCard({ report }: ReportCardProps): React.JSX.Element {
  const status = STATUS_CONFIG[report.status] ?? COMPLETE_STATUS;
  const StatusIcon = status.icon;
  const dateStr = new Date(report.createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return (
    <Link
      href={`/dashboard/reports/${report.id}`}
      className="rounded-lg bg-card p-5 hover:bg-muted transition-colors block"
    >
      <div className="flex items-start gap-3">
        <FileText
          aria-hidden="true"
          className="w-5 h-5 flex-shrink-0 text-muted-foreground"
        />
        <div className="flex-1 min-w-0">
          <h3 className="font-semibold truncate">{report.title}</h3>
          <p className="text-sm text-muted-foreground mt-0.5 truncate">
            {report.queryInput}
          </p>
          <div className="flex items-center gap-3 mt-2">
            <span className="text-xs px-2 py-0.5 rounded-sm bg-muted text-muted-foreground">
              {QUERY_TYPE_LABELS[report.queryType] ?? report.queryType}
            </span>
            <div className={`flex items-center gap-1 text-xs ${status.color}`}>
              <span
                className={`inline-flex ${
                  report.status === "generating" ? "animate-spin" : ""
                }`}
              >
                <StatusIcon className="w-3.5 h-3.5" />
              </span>
              {status.label}
            </div>
            <span className="text-xs text-muted-foreground">{dateStr}</span>
          </div>
        </div>
      </div>
    </Link>
  );
}
