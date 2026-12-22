import { getCurrentUser } from "@/lib/auth";
import { redirect } from "next/navigation";
import { getReportById } from "@/lib/db";
import { ReportViewer } from "@/components/reports/ReportViewer";
import { formatDate } from "@/lib/utils";

export const metadata = {
  title: "View Report",
};

interface Props {
  params: Promise<{ id: string }>;
}

export default async function ReportDetailPage({ params }: Props) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");

  const { id } = await params;

  const report = await getReportById(id, user.id);
  if (!report) {
    redirect("/dashboard/reports");
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-4xl font-extrabold leading-none sm:text-5xl">{report.title}</h1>
        <p className="text-muted-foreground mt-1">
          Generated {formatDate(report.createdAt)}
        </p>
      </div>

      <ReportViewer report={report} />
    </div>
  );
}
