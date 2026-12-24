"use server";

import { newId, runAction } from "@/lib/form-action";
import { FormProblem, recordId, value, type FormState } from "@/lib/forms";

function named(form: FormData, key: string): string {
  const name = value(form, key).trim();
  if (!name)
    throw new FormProblem("Check the marked fields.", {
      [key]: "Enter a name.",
    });
  return name;
}

export async function saveCategoryAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const body = { name: named(form, "name"), notes: value(form, "notes") };
    if (form.get("id")) {
      await client.request("categories.update", {
        pathParameters: { category: recordId(form) },
        body,
      });
      return { message: "Category saved" };
    }
    const response = await client.request("categories.store", { body });
    return {
      message: `${body.name} added`,
      href: `/categories/${newId(response.data)}`,
    };
  });
}

export async function deleteCategoryAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("categories.delete", {
      pathParameters: { category: recordId(form) },
    });
    return { message: "Category deleted", href: "/categories" };
  });
}

export async function saveTagAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    const tag = named(form, "tag");
    const body = { tag, description: value(form, "description") };
    const original = value(form, "original_tag");
    if (original)
      await client.request("tags.update", {
        pathParameters: { tagOrId: original },
        body,
      });
    else await client.request("tags.store", { body });
    return {
      message: original ? "Tag saved" : `${tag} added`,
      href: `/tags/${encodeURIComponent(tag)}`,
    };
  });
}

export async function deleteTagAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("tags.delete", {
      pathParameters: { tagOrId: named(form, "tag") },
    });
    return { message: "Tag deleted", href: "/tags" };
  });
}

export async function saveObjectGroupAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("object-groups.update", {
      pathParameters: { objectGroup: recordId(form) },
      body: { title: named(form, "title") },
    });
    return { message: "Group renamed" };
  });
}

export async function deleteObjectGroupAction(
  _previous: FormState,
  form: FormData,
): Promise<FormState> {
  return runAction(async (client) => {
    await client.request("object-groups.delete", {
      pathParameters: { objectGroup: recordId(form) },
    });
    return { message: "Group deleted", href: "/object-groups" };
  });
}
