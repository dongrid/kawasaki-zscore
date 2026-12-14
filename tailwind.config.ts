import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      // PES 共通（globals.css の CSS 変数）
      colors: {
        accent: {
          DEFAULT: "var(--accent)",
          fill: "var(--accent-fill)",
          hover: "var(--accent-hover)",
          soft: "var(--accent-soft)",
          ring: "var(--accent-ring)",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "Hiragino Sans", "Yu Gothic UI", "Meiryo", "Noto Sans JP", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
