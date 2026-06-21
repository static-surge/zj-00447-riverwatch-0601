/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        "deep-blue": "#0A3D62",
        "ocean-blue": "#1E6091",
        "wave-blue": "#3A86FF",
        "safety-green": "#27AE60",
        "caution-yellow": "#F39C12",
        "warning-orange": "#E67E22",
        "danger-red": "#E74C3C",
        "stone-gray": "#34495E",
        cream: "#F8F9FA",
      },
      fontFamily: {
        display: ['"ZCOOL QingKe HuangYou"', "cursive"],
        body: ['"Noto Sans SC"', "sans-serif"],
      },
      animation: {
        ripple: "ripple 2s ease-out infinite",
        "pulse-slow": "pulse 3s ease-in-out infinite",
        float: "float 6s ease-in-out infinite",
        "slide-up": "slideUp 0.6s ease-out",
        "fade-in": "fadeIn 0.8s ease-out",
      },
      keyframes: {
        ripple: {
          "0%": { transform: "scale(0.8)", opacity: "0.8" },
          "100%": { transform: "scale(2.4)", opacity: "0" },
        },
        float: {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-10px)" },
        },
        slideUp: {
          "0%": { transform: "translateY(20px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
      },
    },
  },
  plugins: [],
};
