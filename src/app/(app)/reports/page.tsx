import { redirect } from "next/navigation";

/** Reports became part of Insights; old bookmarks keep working. */
export default function ReportsPage() {
  redirect("/insights");
}
