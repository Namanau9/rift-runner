import { defineConfig } from "vite";
import tailwind from "@tailwindcss/vite";
export default defineConfig({
  plugins: [tailwind()],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "physics", test: /@dimforge/ },
            { name: "rendering", test: /node_modules[\\/]three/ },
          ],
        },
      },
    },
  },
});
