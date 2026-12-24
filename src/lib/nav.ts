export interface NavLink {
  id: string;
  label: string;
  href: `/${string}`;
  icon: string;
  /** Shown on the settings page and in the command palette. */
  description: string;
  /** Extra words the command palette matches. */
  keywords?: string;
  /** The page reads `?period=`, so moving there keeps the chosen month. */
  period?: true;
}

export interface NavGroup {
  id: string;
  label: string;
  links: readonly NavLink[];
}

/** The daily pages: always visible in the sidebar. */
export const MAIN_NAV: readonly NavLink[] = [
  {
    id: "overview",
    label: "Overview",
    href: "/",
    icon: "home",
    description: "Net worth, this month and what needs attention",
    keywords: "home dashboard",
    period: true,
  },
  {
    id: "transactions",
    label: "Transactions",
    href: "/transactions",
    icon: "swap",
    description: "Everything that came in and went out",
    keywords: "expenses income payments search",
    period: true,
  },
  {
    id: "accounts",
    label: "Accounts",
    href: "/accounts",
    icon: "wallet",
    description: "Balances of your accounts, cards and loans",
    keywords: "bank balance net worth loans",
  },
  {
    id: "budgets",
    label: "Budgets",
    href: "/budgets",
    icon: "pie",
    description: "Monthly limits and what is left of them",
    keywords: "limits spending plan",
    period: true,
  },
  {
    id: "subscriptions",
    label: "Subscriptions",
    href: "/subscriptions",
    icon: "calendar",
    description: "Bills, when they are due and whether they are paid",
    keywords: "bills rent due",
    period: true,
  },
  {
    id: "piggy-banks",
    label: "Savings goals",
    href: "/piggy-banks",
    icon: "target",
    description: "Money you are setting aside",
    keywords: "piggy bank save",
  },
  {
    id: "insights",
    label: "Insights",
    href: "/insights",
    icon: "chart",
    description: "Where your money goes, compared over time",
    keywords: "reports analysis trends categories",
    period: true,
  },
];

export const ORGANISE_NAV: readonly NavLink[] = [
  {
    id: "categories",
    label: "Categories",
    href: "/categories",
    icon: "tag",
    description: "Kinds of spending and income",
    period: true,
  },
  {
    id: "tags",
    label: "Tags",
    href: "/tags",
    icon: "ticket",
    description: "Free-form labels across categories",
  },
  {
    id: "rules",
    label: "Rules",
    href: "/rules",
    icon: "bolt",
    description: "Sort new transactions automatically",
    keywords: "automation",
  },
  {
    id: "recurrences",
    label: "Recurring",
    href: "/recurrences",
    icon: "repeat",
    description: "Transactions created on a schedule",
    keywords: "scheduled repeat",
  },
];

export const ASSISTANT_LINK: NavLink = {
  id: "assistant",
  label: "Assistant",
  href: "/assistant",
  icon: "sparkle",
  description: "Ask questions about your money",
  keywords: "ai chat",
};

/** Everything set up once and rarely visited. Reached through Settings. */
export const SETTINGS_NAV: readonly NavGroup[] = [
  {
    id: "money",
    label: "Money",
    links: [
      {
        id: "currencies",
        label: "Currencies",
        href: "/currencies",
        icon: "coins",
        description: "Turn currencies on and choose your main one",
      },
      {
        id: "exchange-rates",
        label: "Exchange rates",
        href: "/exchange-rates",
        icon: "percent",
        description: "Rates used to convert between currencies",
      },
      {
        id: "preferences",
        label: "Accounts on the overview",
        href: "/preferences",
        icon: "home",
        description: "Choose which accounts the first page lists",
      },
    ],
  },
  {
    id: "data",
    label: "Data",
    links: [
      {
        id: "export",
        label: "Export and import",
        href: "/export",
        icon: "download",
        description: "Download your data as CSV or import statements",
        keywords: "csv backup importer",
      },
      {
        id: "attachments",
        label: "Attachments",
        href: "/attachments",
        icon: "scroll",
        description: "Receipts and files",
        keywords: "receipts files",
      },
      {
        id: "object-groups",
        label: "Groups",
        href: "/object-groups",
        icon: "panel",
        description: "Groups for subscriptions and savings goals",
      },
      {
        id: "link-types",
        label: "Transaction links",
        href: "/link-types",
        icon: "swap",
        description: "Ways to relate two transactions, such as a refund",
        keywords: "link types",
      },
      {
        id: "maintenance",
        label: "Delete data",
        href: "/maintenance",
        icon: "trash",
        description: "Permanently remove whole kinds of data",
        keywords: "maintenance purge destroy",
      },
    ],
  },
  {
    id: "system",
    label: "System",
    links: [
      {
        id: "security",
        label: "Account and security",
        href: "/security",
        icon: "shield",
        description: "Password, two-factor, access tokens, notifications",
        keywords: "password mfa tokens profile notifications email",
      },
      {
        id: "webhooks",
        label: "Webhooks",
        href: "/webhooks",
        icon: "wifi",
        description: "Tell other systems about changes",
      },
      {
        id: "administration",
        label: "Administration",
        href: "/administration",
        icon: "building",
        description: "Its name and main currency",
      },
      {
        id: "users",
        label: "Users",
        href: "/admin/users",
        icon: "users",
        description: "People with access to this installation",
      },
      {
        id: "help",
        label: "Help",
        href: "/help",
        icon: "help",
        description: "Keyboard shortcuts, common questions, versions",
        keywords: "keyboard shortcuts about version",
      },
    ],
  },
];

export const SETTINGS_LINK: NavLink = {
  id: "settings",
  label: "Settings",
  href: "/settings",
  icon: "gear",
  description: "Appearance, currencies, data and system",
  keywords: "appearance theme dark light",
};

export const ALL_NAV_LINKS: readonly NavLink[] = [
  ...MAIN_NAV,
  ...ORGANISE_NAV,
  ASSISTANT_LINK,
  SETTINGS_LINK,
  ...SETTINGS_NAV.flatMap((group) => group.links),
];

const SETTINGS_IDS = new Set(
  SETTINGS_NAV.flatMap((group) => group.links.map((link) => link.id)),
);

export function findNavLinkByPath(pathname: string): NavLink | undefined {
  return ALL_NAV_LINKS.find((link) =>
    link.href === "/"
      ? pathname === "/"
      : pathname === link.href || pathname.startsWith(`${link.href}/`),
  );
}

/** The sidebar entry to highlight: settings pages light up "Settings". */
export function activeNavId(pathname: string): string | undefined {
  const link = findNavLinkByPath(pathname);
  return link && SETTINGS_IDS.has(link.id) ? SETTINGS_LINK.id : link?.id;
}
