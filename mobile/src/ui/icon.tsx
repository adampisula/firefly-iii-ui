import Svg, { Path } from "react-native-svg";

const PATHS = {
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
  list: "M7 4v16M7 20l-3-3M7 4l3 3M17 4v16M17 4l3 3M17 20l-3-3",
  plus: "M12 5v14M5 12h14",
  plan: "M12 3v9h9A9 9 0 1 1 12 3zM16 3.6A9 9 0 0 1 20.4 8",
  wallet: "M4 7h15a1 1 0 0 1 1 1v11H5a1 1 0 0 1-1-1zM4 7l11-3v3M16 13h1",
  search: "M11 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM16 16l4 4",
  back: "M15 5l-7 7 7 7",
  right: "M9 5l7 7-7 7",
  down: "M5 9l7 7 7-7",
  close: "M6 6l12 12M18 6L6 18",
  cart: "M4 5h2l2 10h9l2-7H7M9 19h.1M16 19h.1",
  cup: "M5 8h11v6a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM16 9h2a2 2 0 0 1 0 5h-2",
  train: "M7 4h10v12H7zM7 11h10M9 20l1-4M15 20l-1-4",
  swap: "M5 8h13l-3-3M19 16H6l3 3",
  in: "M12 5v13M7 13l5 5 5-5",
  book: "M5 5h6a1 1 0 0 1 1 1v13a2 2 0 0 0-2-1H5zM19 5h-6a1 1 0 0 0-1 1v13a2 2 0 0 1 2-1h5z",
  house: "M4 11l8-7 8 7v9H4z",
  star: "M12 4l2.4 5 5.6.8-4 4 1 5.6-5-2.7-5 2.7 1-5.6-4-4 5.6-.8z",
  bolt: "M13 3L6 13h5l-1 8 7-10h-5z",
  music: "M9 18V6l10-2v12M6 18h3M16 16h3",
  check: "M5 12l5 5 9-10",
  chart: "M5 20V11M12 20V4M19 20v-6",
  tag: "M4 4h8l8 8-8 8-8-8zM8 8h.1",
  rule: "M5 6h14M5 12h9M5 18h6M18 14v6M15 17h6",
  repeat:
    "M5 12a7 7 0 0 1 12-5l2 2M19 5v4h-4M19 12a7 7 0 0 1-12 5l-2-2M5 19v-4h4",
  gear: "M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M18.4 5.6l-2 2M7.6 16.4l-2 2",
  clip: "M8 12l6-6a3 3 0 0 1 4 4l-8 8a5 5 0 0 1-7-7l7-7",
  bike: "M6 13a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM18 13a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM6 17l4-8h5l3 8M9 9H7",
  sun: "M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8zM12 3v1M12 20v1M3 12h1M20 12h1",
  shield: "M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z",
  lock: "M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3",
  cloud: "M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10 1 3.500 3.500 0 0 1 0 7z",
  offline:
    "M7 18a4 4 0 0 1 0-8 5 5 0 0 1 10 1 3.500 3.500 0 0 1 0 7zM4 4l16 16",
  dots: "M6 12h.1M12 12h.1M18 12h.1",
  del: "M9 6h11v12H9l-5-6zM12 10l4 4M16 10l-4 4",
  cal: "M5 6h14v14H5zM5 10h14M9 4v3M15 4v3",
  face: "M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M9 10v1M15 10v1M9 15c2 1.5 4 1.5 6 0",
  camera: "M4 8h4l1.5-2.5h5L16 8h4v11H4zM12 10.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6z",
  trash: "M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13M10.500 11v5M13.500 11v5",
  edit: "M4 20h4L19 9l-4-4L4 16zM13 7l4 4",
  eye: "M3 12c2.500-4.500 5.500-6.500 9-6.500s6.500 2 9 6.500c-2.500 4.500-5.500 6.500-9 6.500S5.500 16.500 3 12zM12 9.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z",
  heart:
    "M12 20s-8-4.800-8-10.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 8 2.500C20 15.200 12 20 12 20z",
  copy: "M9 9h11v11H9zM5 15H4V4h11v1",
  link: "M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.700-5.700l-1 1M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.700 5.700l1-1",
} as const;

export type IconName = keyof typeof PATHS;

/** Decoration only: the control around it carries the name. */
export function Icon({
  name,
  size = 22,
  color,
}: {
  name: IconName;
  size?: number;
  color: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={PATHS[name]}
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

const WORDS: readonly [RegExp, IconName][] = [
  [/grocer|supermarket|household|shop/i, "cart"],
  [/eat|restaurant|coffee|dining|lunch|bar\b/i, "cup"],
  [/transport|travel|train|bus|fuel|car\b|parking/i, "train"],
  [/hous|rent|mortgage|home/i, "house"],
  [/util|electric|energy|gas|water|power/i, "bolt"],
  [/music|stream|entertain/i, "music"],
  [/health|doctor|pharma|medic|sport|gym/i, "heart"],
  [/internet|phone|mobile|cloud|software/i, "cloud"],
  [/book|educat|school|course/i, "book"],
  [/holiday|trip|vacation|summer/i, "sun"],
  [/insur|emergency|saving/i, "shield"],
  [/bike|cycl/i, "bike"],
  [/fun|gift|hobby|leisure/i, "star"],
];

/** A picture that fits the words, or a plain one for the kind of payment. */
export function iconFor(words: string | null, type = ""): IconName {
  if (type === "transfer") return "swap";
  const match = WORDS.find(([pattern]) => words && pattern.test(words));
  if (match) return match[1];
  return type === "deposit" ? "in" : "tag";
}
