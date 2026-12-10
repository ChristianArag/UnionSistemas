/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        excel: {
          header: "#217346",
          "header-hover": "#1a5c38",
          grid: "#d0d0d0",
          selected: "#21734633",
          active: "#21734655",
          section: "#d9ead3",
          label: "#f2f2f2",
          row: "#e8e8e8",
          formula: "#e6e6e6",
        },
      },
      fontFamily: {
        sheet: [
          "Segoe UI",
          "Calibri",
          "Candara",
          "system-ui",
          "sans-serif",
        ],
      },
      boxShadow: {
        sheet: "0 1px 3px rgba(0,0,0,0.12)",
      },
    },
  },
  plugins: [],
};
