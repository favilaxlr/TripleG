import type { Config } from "tailwindcss";

export default {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        primary: "#0B3B24",
        accent: "#65A30D",
        ice: "#F4F6F8",
        carbon: "#111827",
        slate: "#4B5563",
        border: "#E5E7EB",
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "monospace"],
      },
      borderColor: {
        DEFAULT: "#E5E7EB",
      },
    },
  },
  plugins: [],
} satisfies Config;
