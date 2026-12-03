import { DataExplorer } from "@/components/DataExplorer";
import { validMint } from "@/lib/explorer";
export default async function ExplorerPage({
  searchParams,
}: {
  searchParams: Promise<{ mint?: string }>;
}) {
  const { mint } = await searchParams;
  return (
    <DataExplorer initialMint={mint && validMint(mint) ? mint : undefined} />
  );
}
