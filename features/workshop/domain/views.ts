/** The screens every workshop has, in navigation order. Each is a route: /w/<workshop>/<view>. */
export const WORKSHOP_VIEWS = [
  "story",
  "sources",
  "facilitate",
  "replay",
  "map",
  "examples",
  "scenarios",
  "trace",
  "artifacts",
] as const;

export type WorkshopView = (typeof WORKSHOP_VIEWS)[number];
