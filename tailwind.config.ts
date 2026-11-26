import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#FF4D4D",
          foreground: "#000000",
        },
        secondary: {
          DEFAULT: "#4D94FF",
          foreground: "#000000",
        },
        accent: {
          DEFAULT: "#059669",
          foreground: "#000000",
        },
        background: "#F5F5F7",
        foreground: "#1C1C1E",
        card: {
          DEFAULT: "#FFFFFF",
          foreground: "#1C1C1E",
        },
        muted: {
          DEFAULT: "#F2EEF2",
          foreground: "#475569",
        },
        border: "#E5E5EA",
        destructive: {
          DEFAULT: "#DC2626",
          foreground: "#FFFFFF",
        },
        ring: "#FF4D4D",
      },
      fontFamily: {
        heading: ["Lora", "serif"],
        body: ["Raleway", "sans-serif"],
      },
      borderRadius: {
        lg: "0.75rem",
        md: "0.5rem",
        sm: "0.25rem",
      },
      keyframes: {
        breathe: {
          "0%, 100%": { transform: "scale(1)", opacity: "1" },
          "50%": { transform: "scale(1.02)", opacity: "0.95" },
        },
      },
      animation: {
        breathe: "breathe 4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
