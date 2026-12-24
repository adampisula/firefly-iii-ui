import { Redirect } from "expo-router";

/** An old or mistyped link opens the app where it always starts. */
export default function NotFound() {
  return <Redirect href="/" />;
}
