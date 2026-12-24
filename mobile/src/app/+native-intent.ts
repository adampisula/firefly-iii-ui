/**
 * Links into the app pass here before a page opens. The answer to a browser
 * sign-in is not a page: `signIn` reads it, and nobody should see the code.
 */
export function redirectSystemPath({ path }: { path: string }): string {
  const page = path.replace(/^fireflyphone:/, "").replace(/^\/+/, "");
  if (/^signed-in(?:[?#/]|$)/.test(page)) return "/connect";
  // A file shared from another app; ShareCatcher picks up the file itself.
  if (/^expo-sharing(?:[?#/]|$)/.test(page)) return "/add";
  return path;
}
