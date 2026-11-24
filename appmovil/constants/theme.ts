/** Triple G official brand palette — keep in sync with frontend Tailwind tokens */
export const colors = {
  primary: "#0B3B24",
  accent: "#65A30D",
  white: "#FFFFFF",
  ice: "#F4F6F8",
  carbon: "#111827",
  slate: "#4B5563",
  border: "#E5E7EB",
} as const;

export type BrandColor = keyof typeof colors;
