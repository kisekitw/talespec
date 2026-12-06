import { builtinModules } from "node:module";
import { dirname } from "path";
import { fileURLToPath } from "url";
import { FlatCompat } from "@eslint/eslintrc";
import comments from "@eslint-community/eslint-plugin-eslint-comments/configs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

/**
 * Dependency direction (see AGENTS.md). Inner layers never import outer ones:
 *   lib/domain  ←  lib/facilitation, lib/diagram, lib/voice  ←  lib/ai  ←  app, components
 * Cross-folder imports must use the `@/` alias so these rules can see them;
 * a parent-relative path (`../`) is rejected outright. Tests are exempt so
 * they can wire layers together.
 */
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const BUILTINS = builtinModules.filter((name) => !name.startsWith("_")).map(escape).join("|");

const PARENT_PATH = { regex: "(^|/)\\.\\.(/|$)", message: "跨資料夾請用 @/ 別名，分層規則才看得到。" };
const FRAMEWORKS = [
  { regex: "^react(-dom)?(/.*)?$", message: "內層不依賴 React。" },
  { regex: "^next(/.*)?$", message: "內層不依賴 Next.js。" },
  { regex: "^(ai(/.*)?|@ai-sdk/.*)$", message: "模型呼叫只放在 lib/ai。" },
];
const NODE_IO = { regex: `^(node:.*|(${BUILTINS})(/.*)?)$`, message: "檔案與系統 I/O 只放在 lib/ai 或 app。" };
const UI = { regex: "^@/(components|app)(/.*)?$", message: "內層不依賴畫面或路由。" };
const AI = { regex: "^@/lib/ai(/.*)?$", message: "內層不依賴模型與基礎設施（lib/ai）。" };
const POLICY = { regex: "^@/lib/(facilitation|diagram|voice)(/.*)?$", message: "領域層（lib/domain）是最內層，不依賴其他 lib。" };

const NO_DYNAMIC_IMPORT = {
  selector: "ImportExpression",
  message: "內層不用動態 import；依賴要寫在檔案開頭，分層規則才看得到。",
};
const NO_DYNAMIC_AI_IMPORT = {
  selector: "ImportExpression[source.value=/^(@\\/lib\\/ai|ai$|ai\\/|@ai-sdk\\/)/]",
  message: "畫面不能動態載入 lib/ai 或模型套件；呼叫走 /api。",
};
const NO_COMPUTED_IMPORT = {
  selector: "ImportExpression[source.type!='Literal']",
  message: "動態 import 的路徑要寫成固定字串，分層規則才看得到。",
};

const restrict = (files, patterns, syntax = []) => ({
  files,
  ignores: ["**/*.test.ts", "**/*.test.tsx"],
  rules: {
    "@typescript-eslint/no-restricted-imports": ["error", { patterns }],
    ...(syntax.length ? { "no-restricted-syntax": ["error", ...syntax] } : {}),
  },
});

const eslintConfig = [
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "build/**",
      "next-env.d.ts",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  restrict(["lib/domain/**"], [PARENT_PATH, ...FRAMEWORKS, NODE_IO, UI, AI, POLICY], [NO_DYNAMIC_IMPORT]),
  restrict(
    ["lib/facilitation/**", "lib/diagram/**", "lib/voice/**"],
    [PARENT_PATH, ...FRAMEWORKS, NODE_IO, UI, AI],
    [NO_DYNAMIC_IMPORT],
  ),
  restrict(["lib/ai/**"], [PARENT_PATH, FRAMEWORKS[0], UI]),
  restrict(
    ["components/**"],
    [
      PARENT_PATH,
      { ...AI, message: "畫面只能 import type 自 lib/ai；呼叫走 /api。", allowTypeImports: true },
      NODE_IO,
    ],
    [NO_DYNAMIC_AI_IMPORT, NO_COMPUTED_IMPORT],
  ),
  // A disable comment must name the rule it silences, so it cannot hide an architecture violation.
  comments.recommended,
  {
    rules: {
      "@eslint-community/eslint-comments/no-unlimited-disable": "error",
      "@eslint-community/eslint-comments/disable-enable-pair": ["error", { allowWholeFile: false }],
    },
  },
];

export default eslintConfig;
