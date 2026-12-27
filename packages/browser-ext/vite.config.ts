import path from "node:path";
import { crx, type ManifestV3Export } from "@crxjs/vite-plugin";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteStaticCopy } from "vite-plugin-static-copy";
import manifest from "./manifest.json";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [
    react(),
    crx({ manifest: manifest as unknown as ManifestV3Export }),
    viteStaticCopy({
      targets: [
        {
          src: "assets/*",
          dest: "assets",
          rename: { stripBase: true },
        },
        {
          src: "host-access-config.json",
          dest: ".",
        },
        // The voice runtime loads these files directly from the two asset URLs.
        {
          src: [
            "node_modules/@ricky0123/vad-web/dist/vad.worklet.bundle.min.js",
            "node_modules/@ricky0123/vad-web/dist/silero_vad_legacy.onnx",
            "node_modules/@ricky0123/vad-web/dist/silero_vad_v5.onnx",
          ],
          dest: "assets/vad",
          rename: { stripBase: true },
        },
        {
          src: [
            "node_modules/onnxruntime-web/dist/*.wasm",
            "node_modules/onnxruntime-web/dist/*.mjs",
          ],
          dest: "assets/onnx",
          rename: { stripBase: true },
        },
      ],
    }),
  ],
  // Optimize dependencies - hooks are now properly isolated
  optimizeDeps: {
    // No longer need to exclude hooks since they're not in the main export path
    include: ["react", "react-dom"],
  },
  resolve: {
    // Dedupe React to ensure single instance across all chunks
    dedupe: ["react", "react-dom", "react/jsx-runtime"],
    alias: [
      { find: "~", replacement: path.resolve(__dirname, "./src") },
      { find: "@", replacement: path.resolve(__dirname, "./") },
      // Point to workspace packages source code directly for better dev experience
      {
        find: "@aipexstudio/aipex-core",
        replacement: path.resolve(__dirname, "../core/src/index.ts"),
      },
      {
        find: /^@aipexstudio\/aipex-react\/(.*)$/,
        replacement: path.resolve(__dirname, "../aipex-react/src/$1"),
      },
      {
        find: "@aipexstudio/aipex-react",
        replacement: path.resolve(__dirname, "../aipex-react/src/index.ts"),
      },
      {
        find: /^@aipexstudio\/browser-runtime\/(.*)$/,
        replacement: path.resolve(__dirname, "../browser-runtime/src/$1"),
      },
      {
        find: "@aipexstudio/browser-runtime",
        replacement: path.resolve(__dirname, "../browser-runtime/src/index.ts"),
      },
      {
        find: /^@aipexstudio\/dom-snapshot\/(.*)$/,
        replacement: path.resolve(__dirname, "../dom-snapshot/src/$1"),
      },
      {
        find: "@aipexstudio/dom-snapshot",
        replacement: path.resolve(__dirname, "../dom-snapshot/src/index.ts"),
      },
    ],
  },
  css: {
    postcss: "./postcss.config.js", // Use config file instead of inline
    devSourcemap: true, // Enable sourcemaps for debugging
  },
  build: {
    rollupOptions: {
      input: {
        // Note: sidepanel entry is handled by @crxjs/vite-plugin via manifest.json
        // side_panel.default_path -> src/sidepanel.html -> pages/sidepanel/index.tsx
        options: path.resolve(__dirname, "src/pages/options/index.html"),
      },
    },
    // Ensure CSS is extracted properly
    cssCodeSplit: false,
  },
  server: {
    port: 5173,
    strictPort: true,
    hmr: {
      port: 5173,
      // Improve HMR reliability
      overlay: true,
    },
    // Force watch Tailwind files for better HMR
    watch: {
      ignored: ["!**/node_modules/@tailwindcss/**"],
    },
  },
});
