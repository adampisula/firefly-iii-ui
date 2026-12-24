import type { Metadata } from "next";
import Link from "next/link";
import { Empty, PageHead } from "@/components/kit/page";
import { SheetButton } from "@/components/kit/sheet-button";
import { TagForm } from "@/features/classification/forms";
import { listTags } from "@/features/classification/service";
import { openPage } from "@/lib/page-context";

export const metadata: Metadata = { title: "Tags" };

export default async function TagsPage() {
  const { client } = await openPage();
  const tags = (await listTags(client)).sort((left, right) =>
    left.tag.localeCompare(right.tag),
  );
  const add = (
    <SheetButton label="Add tag">
      <TagForm />
    </SheetButton>
  );
  return (
    <div className="k-page">
      <PageHead title="Tags">{add}</PageHead>
      <section className="k-card">
        {tags.length === 0 ? (
          <Empty icon="ticket" title="No tags yet" action={add}>
            Tags follow a trip, a project or a person across categories.
          </Empty>
        ) : (
          <ul className="k-list k-chips">
            {tags.map((tag) => (
              <li key={tag.id}>
                <Link
                  className="k-chip"
                  href={`/tags/${encodeURIComponent(tag.tag)}`}
                >
                  {tag.tag}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
