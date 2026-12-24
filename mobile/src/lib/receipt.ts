import { Directory, File, Paths } from "expo-file-system";
import * as ImagePicker from "expo-image-picker";
import { useSyncExternalStore } from "react";
import { attachFile } from "../../../src/features/entry/writes.ts";
import type { ApiClient } from "./api";
import { createStore } from "./store";

export interface Receipt {
  uri: string;
  name: string;
}

/** The photo that goes with the transaction being added. */
const store = createStore<Receipt | null>(null);
export const setReceipt = (receipt: Receipt | null) => store.set(receipt);
export const useReceipt = () =>
  useSyncExternalStore(store.subscribe, store.get);

/**
 * What another app shares is gone once it is marked as received, so it is
 * copied first. Only the last one is kept.
 */
export async function keepShared(uri: string, name: string): Promise<Receipt> {
  const folder = new Directory(Paths.cache, "shared");
  if (folder.exists) folder.delete();
  folder.create();
  const copy = new File(folder, `receipt-${Date.now()}`);
  // Android gives "file:/path", with one slash.
  await new File(uri.replace(/^file:\/+/, "file:///")).copy(copy);
  return { uri: copy.uri, name };
}

/** Null when nothing was chosen; throws when the camera is not allowed. */
export async function choosePhoto(
  from: "camera" | "library",
): Promise<Receipt | null> {
  if (from === "camera") {
    const allowed = await ImagePicker.requestCameraPermissionsAsync();
    if (!allowed.granted)
      throw new Error("Allow the camera in the phone's settings first.");
  }
  const options: ImagePicker.ImagePickerOptions = {
    mediaTypes: ["images"],
    quality: 0.6,
  };
  const result = await (from === "camera"
    ? ImagePicker.launchCameraAsync(options)
    : ImagePicker.launchImageLibraryAsync(options));
  const photo = result.canceled ? undefined : result.assets[0];
  if (!photo) return null;
  const day = new Date().toISOString().slice(0, 16).replace("T", " ");
  return {
    uri: photo.uri,
    name: photo.fileName ?? `Receipt ${day.replace(":", ".")}.jpg`,
  };
}

export async function sendReceipt(
  client: ApiClient,
  journalId: string,
  receipt: Receipt,
): Promise<void> {
  await attachFile(
    client,
    journalId,
    receipt.name,
    await new File(receipt.uri).bytes(),
  );
}
