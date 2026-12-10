import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: "#0B2A5B",
          "blue-dark": "#071D40",
          "blue-light": "#164085",
          saffron: "#F59E0B",
          "saffron-dark": "#D97706",
          "saffron-light": "#FEF3C7",
          cream: "#FFF9F0",
          surface: "#FFFFFF",
          muted: "#F3EDE2",
          ink: "#0F172A",
          "ink-muted": "#475569",
        },
        status: {
          success: "#15803D",
          "success-bg": "#DCFCE7",
          danger: "#B91C1C",
          "danger-bg": "#FEE2E2",
          warning: "#B45309",
          "warning-bg": "#FEF3C7",
          info: "#1D4ED8",
          "info-bg": "#DBEAFE",
        },
      },
      fontSize: {
        base: ["1.125rem", { lineHeight: "1.6" }], // 18px base
        sm: ["0.9375rem", { lineHeight: "1.5" }],
        lg: ["1.25rem", { lineHeight: "1.5" }],
        xl: ["1.5rem", { lineHeight: "1.35" }],
        "2xl": ["1.875rem", { lineHeight: "1.25" }],
        "3xl": ["2.25rem", { lineHeight: "1.2" }],
      },
      borderRadius: {
        card: "16px",
        control: "12px",
      },
      minHeight: {
        touch: "48px",
      },
      minWidth: {
        touch: "48px",
      },
    },
  },
  plugins: [],
};

export default config;
