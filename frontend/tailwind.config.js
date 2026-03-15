/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx,ts,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        /* Palette Fintech Dark */
        surface: {
          900: "#0A0E1A",   // fond principal
          800: "#0F1629",   // sidebar / header
          700: "#141D35",   // cards
          600: "#1A2540",   // inputs / hover
          500: "#243050",   // border subtile
        },
        accent: {
          blue:   "#3B82F6",
          violet: "#8B5CF6",
          cyan:   "#06B6D4",
          emerald:"#10B981",
        },
        risk: {
          high:    "#EF4444",
          suspect: "#F59E0B",
          normal:  "#10B981",
        },
      },
      fontFamily: {
        sans: ["'DM Sans'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
      boxShadow: {
        card: "0 4px 24px rgba(0,0,0,0.4)",
        glow: "0 0 20px rgba(59,130,246,0.15)",
      },
      animation: {
        "fade-in": "fadeIn 0.3s ease-out",
        "slide-in": "slideIn 0.25s ease-out",
        "pulse-slow": "pulse 3s cubic-bezier(0.4,0,0.6,1) infinite",
      },
      keyframes: {
        fadeIn:  { from: { opacity: 0 }, to: { opacity: 1 } },
        slideIn: { from: { opacity: 0, transform: "translateY(-6px)" }, to: { opacity: 1, transform: "translateY(0)" } },
      },
    },
  },
  plugins: [],
};
 