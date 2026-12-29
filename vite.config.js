import { defineConfig } from "vite"
import solid from "vite-plugin-solid"
import scopedStyling from "./vite-plugins/solidjs-scoped-styling";
import autoImportScopedStyles from "./vite-plugins/auto-import-scoped-styles";
import checker from 'vite-plugin-checker';
import AutoImport from "unplugin-auto-import/vite"
import grapqlMinimizer from "./vite-plugins/graphql-minimize";
import openInEditor from "./vite-plugins/open-in-editor";
import serviceWorker from "./vite-plugins/service-worker";
import { fileURLToPath } from "node:url";

const __PORT__ = 5173;
const __DEBUG_PORT__ = 5174;
const __BASE__ = "/legendary-octo-barnacle";


// eslint-disable-next-line no-undef
const branch = process.env.SAFE_BRANCH_NAME || "main";

export default defineConfig({
  plugins: [
    scopedStyling(),
    autoImportScopedStyles(),
    grapqlMinimizer(),
    openInEditor(),
    serviceWorker(),
    solid(),
    checker({
      eslint: {
        lintCommand: 'eslint "./src/**/*.{js,jsx}" "./src/**/*.scoped.css"', // Fail on Lint errors
      },
    }),
    AutoImport({
      include: [
        /\.jsx$/,
        /\.js$/,
      ],
      imports: [
        "solid-js",
        {
          "@solidjs/router": [
            "A", "Navigate", "useLocation", "useNavigate", "useParams"
          ],
        },
      ],
      dirsScanOptions: {
        fileFilter: file => {
          return file.endsWith(".js") || file.endsWith(".jsx") || file.endsWith(".ts") || file.endsWith(".tsx");
        }
      },
      dirs: [
        "./src/assets",
        "./src/components/**",
        "./src/app",
        "./src/state",
        "./src/hooks",
        "./src/pages/**",
        "./src/api/api.js",
        "./src/constants/constants.js",
        "./src/utils/utils.js",
      ],
    })
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  base: __BASE__ + (branch !== "main" ? "/branches/" + branch : ""),
  build: {
    chunkSizeWarningLimit: 1000,
    target: "es2024",
    minify: "terser",
    // Sequences and inlined variables make the raw size smaller, but the gzip size larger
    terserOptions: {
      ecma: 2020,
      compress: { passes: 2, sequences: false, reduce_vars: false },
    },
  },
  css: {
    devSourcemap: true,
    modules: {
      localsConvention: "camelCaseOnly"
    }
  },
  define: {
    __PORT__,
    __DEBUG_PORT__,
    __BASE__: JSON.stringify(__BASE__),
    // Branch is definitely just a string, but this is the only way to pass a string, dont ask why
    __BRANCH__: JSON.stringify(branch),
    // Set by the deploy script, other builds don't have any deployment details
    // eslint-disable-next-line no-undef
    __DEPLOYMENT__: process.env.DEPLOYMENT_INFO || "null",
  },
  server: {
    port: __PORT__
  }
});
