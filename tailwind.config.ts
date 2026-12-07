import type { Config } from "tailwindcss";

const c = (v: string) => `hsl(var(--${v}))`;
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        border: c("border"), background: c("background"), foreground: c("foreground"), muted: c("muted"),
        "muted-foreground": c("muted-foreground"), card: c("card"), primary: c("primary"),
        "primary-foreground": c("primary-foreground"), signal: c("signal"), amber: c("amber"),
      },
      fontFamily: {
        sans: ["var(--font-body)", "Noto Sans Devanagari", "Mangal", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Noto Sans Devanagari", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
} satisfies Config;
