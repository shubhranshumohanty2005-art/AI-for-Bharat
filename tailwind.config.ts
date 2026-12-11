import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["selector", '[data-theme="dark"]'],
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          blue: "rgb(var(--color-brand-blue) / <alpha-value>)",
          "blue-dark": "rgb(var(--color-brand-blue-dark) / <alpha-value>)",
          "blue-light": "rgb(var(--color-brand-blue-light) / <alpha-value>)",
          heading: "rgb(var(--color-brand-heading) / <alpha-value>)",
          saffron: "rgb(var(--color-brand-saffron) / <alpha-value>)",
          "saffron-dark": "rgb(var(--color-brand-saffron-dark) / <alpha-value>)",
          "saffron-light": "rgb(var(--color-brand-saffron-light) / <alpha-value>)",
          cream: "rgb(var(--color-brand-cream) / <alpha-value>)",
          surface: "rgb(var(--color-brand-surface) / <alpha-value>)",
          muted: "rgb(var(--color-brand-muted) / <alpha-value>)",
          ink: "rgb(var(--color-brand-ink) / <alpha-value>)",
          "ink-muted": "rgb(var(--color-brand-ink-muted) / <alpha-value>)",
        },
        status: {
          success: "rgb(var(--color-status-success) / <alpha-value>)",
          "success-bg": "rgb(var(--color-status-success-bg) / <alpha-value>)",
          danger: "rgb(var(--color-status-danger) / <alpha-value>)",
          "danger-bg": "rgb(var(--color-status-danger-bg) / <alpha-value>)",
          warning: "rgb(var(--color-status-warning) / <alpha-value>)",
          "warning-bg": "rgb(var(--color-status-warning-bg) / <alpha-value>)",
          info: "rgb(var(--color-status-info) / <alpha-value>)",
          "info-bg": "rgb(var(--color-status-info-bg) / <alpha-value>)",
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
