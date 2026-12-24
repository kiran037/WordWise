import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Preserved legacy static WordWise v1 files & scripts
    "js/**",
    "css/**",
    "assets/**",
    "supabase/functions/**",
    "apps/api/dist/**",
    "apps/api/drizzle/**"
  ])
]);

export default eslintConfig;
