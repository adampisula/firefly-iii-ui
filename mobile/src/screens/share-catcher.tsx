import { router } from "expo-router";
import { useIncomingShare } from "expo-sharing";
import { useEffect } from "react";
import { keepShared, setReceipt } from "@/lib/receipt";
import { toast } from "@/ui/toast";

/** A photo or PDF shared from another app starts a new transaction. */
export function ShareCatcher() {
  const { resolvedSharedPayloads, clearSharedPayloads, error } =
    useIncomingShare();
  const shared = resolvedSharedPayloads[0];
  useEffect(() => {
    if (!shared?.contentUri) return;
    const name = shared.originalName ?? "Receipt";
    keepShared(shared.contentUri, name)
      .then((receipt) => {
        setReceipt(receipt);
        // Goes to the one being typed, if there is one.
        router.navigate("/add");
      })
      .catch(() => toast("That file could not be read.", { bad: true }))
      .finally(clearSharedPayloads);
  }, [shared, clearSharedPayloads]);
  useEffect(() => {
    if (!error) return;
    toast("That file could not be read.", { bad: true });
    // Otherwise sharing the same file again would do nothing.
    clearSharedPayloads();
  }, [error, clearSharedPayloads]);
  return null;
}
