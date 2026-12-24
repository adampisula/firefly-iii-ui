"use client";

import { SHORTCUTS } from "@/lib/shortcuts";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import {
  ASSISTANT_LINK,
  MAIN_NAV,
  ORGANISE_NAV,
  SETTINGS_LINK,
  activeNavId,
  type NavLink,
} from "@/lib/nav";
import {
  applyAppearance,
  clearAppearanceCache,
  getAppearanceServerSnapshot,
  getAppearanceSnapshot,
  hydrateAppearanceFromServer,
  saveAppearance,
  subscribeDisplayPreferences,
} from "@/lib/appearance-store";
import { Icon } from "@/components/ui/icon";
import { Sheet } from "@/components/kit/sheet";
import { Toaster } from "@/components/kit/toast";
import { QuickAdd } from "@/features/entry/quick-add";
import { onShellEvents, type AddRequest } from "./bus";
import { CommandPalette, type PaletteAction } from "./command-palette";
import { usePrivacy } from "./privacy-context";
import styles from "./shell.module.css";

export interface ShellUser {
  email: string;
  role: string | null;
}

const JUMPS: Readonly<Record<string, string>> = {
  o: "/",
  t: "/transactions",
  a: "/accounts",
  b: "/budgets",
  s: "/subscriptions",
  i: "/insights",
};

function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))
  );
}

/** Links that keep the chosen period when both pages understand it. */
function NavItems({
  links,
  className,
  onNavigate,
}: {
  links: readonly NavLink[];
  className: string;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const period = useSearchParams().get("period");
  const active = activeNavId(pathname);
  return links.map((link) => (
    <Link
      key={link.id}
      className={className}
      href={
        link.period && period
          ? `${link.href}?period=${encodeURIComponent(period)}`
          : link.href
      }
      aria-current={link.id === active ? "page" : undefined}
      title={link.label}
      onClick={onNavigate}
    >
      <Icon name={link.icon} size={19} />
      <span>{link.label}</span>
    </Link>
  ));
}

function NavList(props: Parameters<typeof NavItems>[0]) {
  return (
    <Suspense fallback={null}>
      <NavItems {...props} />
    </Suspense>
  );
}

export function AppShell({
  user,
  assistant,
  children,
}: {
  user: ShellUser;
  assistant: boolean;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { privacy, setPrivacy } = usePrivacy();
  const settings = useSyncExternalStore(
    subscribeDisplayPreferences,
    getAppearanceSnapshot,
    getAppearanceServerSnapshot,
  );
  const [open, setOpen] = useState<
    "palette" | "more" | "shortcuts" | AddRequest | null
  >(null);
  const close = useCallback(() => setOpen(null), []);
  const main = useRef<HTMLElement>(null);
  const dark = useSyncExternalStore(
    subscribeDisplayPreferences,
    () => document.documentElement.dataset.theme === "dark",
    () => false,
  );

  useEffect(() => {
    // The server needs the time zone to know which day it is here.
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!document.cookie.includes(`ff_tz=${encodeURIComponent(zone)}`)) {
      document.cookie = `ff_tz=${encodeURIComponent(zone)}; path=/; max-age=31536000; samesite=lax`;
      router.refresh();
    }
    void hydrateAppearanceFromServer();
    const renewed = Number(sessionStorage.getItem("ff.renewed"));
    if (Date.now() - renewed > 12 * 60 * 60 * 1000) {
      void fetch("/api/auth/session", { method: "PATCH" })
        .then((response) => {
          if (response.ok)
            sessionStorage.setItem("ff.renewed", String(Date.now()));
        })
        .catch(() => undefined);
    }
  }, [router]);

  useEffect(() => {
    main.current?.scrollTo(0, 0);
  }, [pathname]);

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    if (settings.theme !== "system") return;
    const listener = () => applyAppearance(settings);
    media.addEventListener("change", listener);
    return () => media.removeEventListener("change", listener);
  }, [settings]);

  const toggleTheme = () =>
    void saveAppearance({ ...settings, theme: dark ? "light" : "dark" });
  const disconnect = async () => {
    await fetch("/api/auth/session", { method: "DELETE" });
    clearAppearanceCache();
    router.replace("/connect");
    router.refresh();
  };

  useEffect(
    () => onShellEvents({ add: setOpen, palette: () => setOpen("palette") }),
    [],
  );

  useEffect(() => {
    let jumping = 0;
    const onKey = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if ((event.metaKey || event.ctrlKey) && key === "k") {
        event.preventDefault();
        setOpen((current) => (current ? current : "palette"));
        return;
      }
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.repeat ||
        isTyping(event.target) ||
        document.querySelector("dialog[open]")
      )
        return;
      if (Date.now() - jumping < 1200 && JUMPS[key]) {
        jumping = 0;
        router.push(JUMPS[key]);
        return;
      }
      jumping = 0;
      if (key === "g") jumping = Date.now();
      else if (key === "/") {
        event.preventDefault();
        setOpen("palette");
      } else if (key === "n") {
        event.preventDefault();
        setOpen({});
      } else if (key === "h") setPrivacy(!privacy);
      else if (key === "?") setOpen("shortcuts");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router, privacy, setPrivacy]);

  const actions: PaletteAction[] = [
    {
      label: "Add expense",
      icon: "plus",
      keywords: "new transaction withdrawal spend",
      shortcut: "N",
      run: () => setOpen({ type: "withdrawal" }),
    },
    {
      label: "Add income",
      icon: "arrowDown",
      keywords: "new transaction deposit salary",
      run: () => setOpen({ type: "deposit" }),
    },
    {
      label: "Add transfer",
      icon: "swap",
      keywords: "new transaction move between accounts",
      run: () => setOpen({ type: "transfer" }),
    },
    {
      label: privacy ? "Show amounts" : "Hide amounts",
      icon: privacy ? "eye" : "eyeoff",
      keywords: "privacy",
      shortcut: "H",
      run: () => setPrivacy(!privacy),
    },
    {
      label: dark ? "Use light theme" : "Use dark theme",
      icon: dark ? "sun" : "moon",
      keywords: "appearance mode",
      run: toggleTheme,
    },
    {
      label: "Keyboard shortcuts",
      icon: "help",
      shortcut: "?",
      run: () => setOpen("shortcuts"),
    },
    {
      label: "Disconnect this browser",
      icon: "logout",
      keywords: "log out sign out",
      run: () => void disconnect(),
    },
  ];

  const secondary = assistant ? [ASSISTANT_LINK] : [];
  const privacyButton = (
    <button
      className={styles.tool}
      type="button"
      aria-pressed={privacy}
      aria-label="Hide amounts"
      title={privacy ? "Show amounts (H)" : "Hide amounts (H)"}
      onClick={() => setPrivacy(!privacy)}
    >
      <Icon name={privacy ? "eyeoff" : "eye"} size={19} />
    </button>
  );

  return (
    <div className={styles.frame}>
      <a className={styles.skipLink} href="#main-content">
        Skip to main content
      </a>
      <div className={styles.slab}>
        <aside className={styles.rail} aria-label="Primary navigation">
          <Link className={styles.brand} href="/">
            <span className={styles.brandMark} aria-hidden="true">
              <Icon name="verdelo" size={20} />
            </span>
            <span>Firefly</span>
          </Link>
          <nav className={styles.nav}>
            <NavList
              links={[...MAIN_NAV, ...secondary]}
              className={styles.navLink}
            />
            <p>Organise</p>
            <NavList links={ORGANISE_NAV} className={styles.navLink} />
          </nav>
          <div className={styles.railFoot}>
            <NavList links={[SETTINGS_LINK]} className={styles.navLink} />
          </div>
        </aside>

        <div className={styles.stage}>
          <header className={styles.topbar}>
            <Link className={styles.mobileBrand} href="/" aria-label="Overview">
              <span className={styles.brandMark} aria-hidden="true">
                <Icon name="verdelo" size={18} />
              </span>
            </Link>
            <button
              className={styles.search}
              type="button"
              aria-label="Search"
              onClick={() => setOpen("palette")}
            >
              <Icon name="search" size={18} />
              <span>Search or jump to…</span>
              <kbd>Ctrl K</kbd>
            </button>
            <div className={styles.tools}>
              {privacyButton}
              <button
                className={styles.tool}
                type="button"
                aria-label={dark ? "Use light theme" : "Use dark theme"}
                title={dark ? "Light theme" : "Dark theme"}
                onClick={toggleTheme}
              >
                <Icon name={dark ? "sun" : "moon"} size={19} />
              </button>
              <button
                className={`k-btn k-btn--primary ${styles.add}`}
                type="button"
                title="Add transaction (N)"
                onClick={() => setOpen({})}
              >
                <Icon name="plus" size={18} />
                Add
              </button>
            </div>
          </header>
          <main
            className={styles.main}
            id="main-content"
            tabIndex={-1}
            ref={main}
          >
            {children}
          </main>
        </div>
      </div>

      <nav className={styles.bottomNav} aria-label="Frequent destinations">
        <NavList links={MAIN_NAV.slice(0, 2)} className={styles.bottomLink} />
        <button
          className={styles.bottomAdd}
          type="button"
          aria-label="Add transaction"
          onClick={() => setOpen({})}
        >
          <Icon name="plus" size={24} />
        </button>
        <NavList links={[MAIN_NAV[3]]} className={styles.bottomLink} />
        <button
          className={styles.bottomLink}
          type="button"
          onClick={() => setOpen("more")}
        >
          <Icon name="more" size={19} />
          <span>More</span>
        </button>
      </nav>

      {open === "palette" ? (
        <CommandPalette
          onClose={close}
          actions={actions}
          assistant={assistant}
        />
      ) : null}
      {open === "more" ? (
        <Sheet title="All pages" onClose={close}>
          <div className={styles.moreGrid}>
            <NavList
              links={[
                ...MAIN_NAV,
                ...secondary,
                ...ORGANISE_NAV,
                SETTINGS_LINK,
              ]}
              className={styles.moreLink}
              onNavigate={close}
            />
          </div>
          <div className={styles.moreFoot}>
            <span className="k-muted k-small">{user.email}</span>
            <button
              className="k-btn k-btn--sm"
              type="button"
              onClick={() => void disconnect()}
            >
              Disconnect
            </button>
          </div>
        </Sheet>
      ) : null}
      {open === "shortcuts" ? (
        <Sheet title="Keyboard shortcuts" onClose={close}>
          <dl className="k-facts">
            {SHORTCUTS.map(([keys, label]) => (
              <div key={keys}>
                <dt>{label}</dt>
                <dd>
                  <kbd className="k-kbd">{keys}</kbd>
                </dd>
              </div>
            ))}
          </dl>
        </Sheet>
      ) : null}
      {open !== null && typeof open === "object" ? (
        <QuickAdd request={open} onClose={close} />
      ) : null}
      <Toaster />
      <span className="k-sr" aria-live="polite">
        {privacy ? "Amounts are hidden" : "Amounts are visible"}
      </span>
    </div>
  );
}
