import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";
import { api } from "./client";

/** Fetches a file from Firefly and hands it to the phone's viewers. */
export async function openFile(file: {
  id: string;
  filename: string;
  mime: string;
}) {
  const response = await api().request<Uint8Array>("attachments.download", {
    pathParameters: { attachment: file.id },
    responseType: "binary",
  });
  const name = file.filename.replace(/[^\w.-]+/g, "_") || "file";
  const target = new File(Paths.cache, name);
  target.write(response.data);
  await Sharing.shareAsync(target.uri, { mimeType: file.mime });
  target.delete();
}
