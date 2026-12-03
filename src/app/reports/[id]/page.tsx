import Link from "next/link";
import { notFound } from "next/navigation";
import { readState } from "@/lib/ops/store";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export default async function PublishedReport({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const state = await readState();
  const report = state.reports.find((r) => r.id === id && r.publishedAt);
  if (!report) notFound();
  const project = state.projects.find((p) => p.id === report.projectId);
  return (
    <main className="published-report">
      <Link className="wordmark" href="/">
        Proteus
      </Link>
      <p className="ops-muted">
        {project?.name} · Published{" "}
        {new Date(report.publishedAt!).toLocaleString("en-GB", {
          timeZone: "UTC",
        })}{" "}
        UTC
      </p>
      <h1>{report.title}</h1>
      <div className="report-body">{report.body}</div>
      <details>
        <summary>Saved source evidence</summary>
        <pre>{JSON.stringify(report.evidence || [], null, 2)}</pre>
      </details>
      <footer>
        Reviewed and approved by {report.approvedBy}. Team-provided context is
        not independently verified.
        <br />
        <a href="https://www.coingecko.com/en/api">Data by CoinGecko API</a>
      </footer>
    </main>
  );
}
