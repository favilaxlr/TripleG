/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        primary: "#0B3B24",
        accent: "#65A30D",
        ice: "#F4F6F8",
        carbon: "#111827",
        slate: "#4B5563",
        border: "#E5E7EB",
      },
    },
  },
  plugins: [],
};
