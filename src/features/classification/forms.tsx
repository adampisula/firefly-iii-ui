"use client";

import { ActionButton, EntityForm } from "@/components/kit/form";
import {
  deleteCategoryAction,
  deleteObjectGroupAction,
  deleteTagAction,
  saveCategoryAction,
  saveObjectGroupAction,
  saveTagAction,
} from "./actions";
import type { CategoryRecord, TagRecord } from "./service";

export function CategoryForm({ category }: { category?: CategoryRecord }) {
  return (
    <EntityForm
      action={saveCategoryAction}
      hidden={category ? { id: category.id } : undefined}
      fields={[
        {
          name: "name",
          label: "Name",
          value: category?.name,
          required: true,
          placeholder: "Groceries",
        },
        {
          name: "notes",
          label: "Notes",
          kind: "notes",
          value: category?.notes,
          extra: true,
        },
      ]}
      submit={category ? "Save changes" : "Add category"}
    />
  );
}

export function DeleteCategory({ id, name }: { id: string; name: string }) {
  return (
    <ActionButton
      action={deleteCategoryAction}
      fields={{ id }}
      label="Delete"
      title={`Delete ${name}?`}
      confirmLabel="Delete category"
    >
      <p>
        Its transactions stay and will have no category. This cannot be undone.
      </p>
    </ActionButton>
  );
}

export function TagForm({ tag }: { tag?: TagRecord }) {
  return (
    <EntityForm
      action={saveTagAction}
      hidden={tag ? { original_tag: tag.tag } : undefined}
      fields={[
        {
          name: "tag",
          label: "Name",
          value: tag?.tag,
          required: true,
          placeholder: "summer-2027",
        },
        {
          name: "description",
          label: "Description",
          kind: "notes",
          value: tag?.description,
          extra: true,
        },
      ]}
      submit={tag ? "Save changes" : "Add tag"}
    />
  );
}

export function DeleteTag({ tag }: { tag: string }) {
  return (
    <ActionButton
      action={deleteTagAction}
      fields={{ tag }}
      label="Delete"
      title={`Delete ${tag}?`}
      confirmLabel="Delete tag"
    >
      <p>Its transactions stay and lose this tag. This cannot be undone.</p>
    </ActionButton>
  );
}

export function GroupForm({ id, title }: { id: string; title: string }) {
  return (
    <EntityForm
      action={saveObjectGroupAction}
      hidden={{ id }}
      fields={[{ name: "title", label: "Name", value: title, required: true }]}
      submit="Rename"
    />
  );
}

export function DeleteGroup({ id, title }: { id: string; title: string }) {
  return (
    <ActionButton
      action={deleteObjectGroupAction}
      fields={{ id }}
      label="Delete"
      title={`Delete ${title}?`}
      confirmLabel="Delete group"
      className="k-btn k-btn--danger k-btn--sm"
    >
      <p>What is in this group stays, without a group.</p>
    </ActionButton>
  );
}
