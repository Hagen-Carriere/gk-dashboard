import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "#0c0c0e",
        "bg-card": "#16161a",
        "bg-card-hover": "#1c1c22",
        text: "#e8e6e3",
        "text-muted": "#8b8991",
        "text-dim": "#5a585f",
        accent: "#c9a84c",
        "accent-dim": "rgba(201, 168, 76, 0.12)",
        border: "#2a2a30",
        "tag-bg": "#1e1e24",
        "tag-text": "#9d9ba1",
      },
      fontFamily: {
        sans: ["var(--font-dm-sans)", "sans-serif"],
        mono: ["var(--font-jetbrains)", "monospace"],
      },
      borderRadius: {
        card: "10px",
      },
    },
  },
  plugins: [],
};

export default config;
