import { redirect } from "next/navigation";
import { one, type SearchParams } from "@/lib/page-context";

/** Searching happens in the transaction list; old links keep working. */
export default async function SearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const query = one(params.q) ?? one(params.query) ?? "";
  redirect(
    query
      ? `/transactions?period=all&q=${encodeURIComponent(query)}`
      : "/transactions",
  );
}
