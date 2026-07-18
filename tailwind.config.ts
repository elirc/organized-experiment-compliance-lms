import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#14213d",
        paper: "#fefcf5",
        signal: "#ff7a00",
        moss: "#375534",
        danger: "#9f1d1d"
      },
      fontFamily: {
        display: ["Georgia", "serif"],
        body: ["'Segoe UI'", "sans-serif"]
      }
    }
  },
  plugins: []
};

export default config;
