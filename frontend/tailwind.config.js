/** @type {import('tailwindcss').Config} */
const token = (name) => `rgb(var(--${name}) / <alpha-value>)`;

module.exports = {
  content: ["./src/**/*.{js,jsx,ts,tsx}", "./public/index.html"],
  theme: {
    extend: {
      colors: {
        bg: token("bg"),
        surface: token("surface"),
        "surface-2": token("surface-2"),
        "surface-3": token("surface-3"),
        line: token("line"),
        ink: token("ink"),
        muted: token("muted"),
        subtle: token("subtle"),
        accent: token("accent"),
        "accent-ink": token("accent-ink"),
        danger: token("danger"),
        success: token("success"),
      },
      fontFamily: {
        sans: ["Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "Roboto", "sans-serif"],
        display: ["'Plus Jakarta Sans'", "Inter", "sans-serif"],
      },
      borderRadius: { "4xl": "2rem" },
      boxShadow: {
        card: "0 1px 2px rgb(0 0 0 / 0.04), 0 4px 16px -4px rgb(0 0 0 / 0.06)",
        pop: "0 12px 40px -8px rgb(0 0 0 / 0.25)",
      },
      keyframes: {
        "pop-in": { "0%": { transform: "scale(.6)", opacity: 0 }, "60%": { transform: "scale(1.15)" }, "100%": { transform: "scale(1)", opacity: 1 } },
        "heart-burst": {
          "0%": { transform: "scale(0)", opacity: 0 },
          "15%": { transform: "scale(1.2)", opacity: 1 },
          "30%": { transform: "scale(.95)" },
          "45%,80%": { transform: "scale(1)", opacity: 1 },
          "100%": { transform: "scale(1.1) translateY(-30px)", opacity: 0 },
        },
        shimmer: { "100%": { transform: "translateX(100%)" } },
        "typing-dot": { "0%,60%,100%": { transform: "translateY(0)", opacity: 0.4 }, "30%": { transform: "translateY(-4px)", opacity: 1 } },
        ripple: { "0%": { transform: "scale(.8)", opacity: 0.6 }, "100%": { transform: "scale(2.4)", opacity: 0 } },
      },
      animation: {
        "pop-in": "pop-in .35s cubic-bezier(.2,.9,.3,1.3)",
        "heart-burst": "heart-burst 1s ease-out forwards",
        shimmer: "shimmer 1.6s infinite",
        "typing-dot": "typing-dot 1.2s infinite",
        ripple: "ripple 2.4s cubic-bezier(.2,.6,.4,1) infinite",
      },
    },
  },
  plugins: [],
};
