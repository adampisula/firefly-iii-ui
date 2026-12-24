import { router } from "expo-router";

/** A link or a shared photo can start the app on a page with nothing behind. */
export const goBack = () =>
  router.canGoBack() ? router.back() : router.replace("/");
