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
 * Architecture rules (see AGENTS.md).
 *
 * Feature-driven Clean Architecture: each `features/<feature>` has
 *   domain  ←  application  ←  infrastructure, ui
 * and `app/` is the composition root that wires adapters into the UI and routes.
 * `shared/` sits below every feature and never imports one.
 *
 * Cross-folder imports must use the `@/` alias so these rules can see them;
 * a parent-relative path (`../`) is rejected outright. Tests are exempt so
 * they can wire layers together.
 *
 * In flat config the last block that sets a rule wins for a file, so every
 * layer below gets one complete rule set over globs that do not overlap.
 */
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const BUILTINS = builtinModules.filter((name) => !name.startsWith("_")).map(escape).join("|");

const PARENT_PATH = { regex: "(^|/)\\.\\.(/|$)", message: "跨資料夾請用 @/ 別名，分層規則才看得到。" };
const REACT = { regex: "^react(-dom)?(/.*)?$", message: "這一層不依賴 React。" };
const MODEL_SDK = { regex: "^(ai(/.*)?|@ai-sdk/.*)$", message: "模型呼叫只放在 infrastructure。" };
const NODE_IO = { regex: `^(node:.*|(${BUILTINS})(/.*)?)$`, message: "檔案與系統 I/O 只放在 infrastructure 或 app。" };
const APP = { regex: "^@/app(/.*)?$", message: "只有 app/ 能組裝其他層，其他層不 import app/。" };
const FEATURES = { regex: "^@/features(/.*)?$", message: "shared/ 在所有功能之下，不 import features/。" };
const OUTER_THAN_DOMAIN = {
  regex: "^@/(features/[^/]+/(application|infrastructure|ui)|shared/(ui|infrastructure))(/.*)?$",
  message: "domain 是最內層，只依賴其他 domain 與 shared/kernel。",
};
const OUTER_THAN_APPLICATION = {
  regex: "^@/(features/[^/]+/(infrastructure|ui)|shared/(ui|infrastructure))(/.*)?$",
  message: "application 只依賴 domain 與 application；外部 I/O 用 port 介面，由 infrastructure 實作。",
};
const UI_FROM_INFRASTRUCTURE = { regex: "^@/(features/[^/]+/ui|shared/ui)(/.*)?$", message: "infrastructure 不依賴畫面。" };
const INFRASTRUCTURE_FROM_UI = {
  regex: "^@/(features/[^/]+|shared)/infrastructure(/.*)?$",
  message: "畫面只能 import type 自 infrastructure；實作由 app/ 注入。",
  allowTypeImports: true,
};

// Only layer folders are importable: no barrels at a feature or shared root, no stray folders.
const LAYER_PATH_ONLY = {
  regex:
    "^@/(features/[^/]+|shared)/?$|^@/features/[^/]+/(?!(domain|application|infrastructure|ui)/)|^@/shared/(?!(kernel|ui|infrastructure)/)",
  message: "只從層資料夾 import（domain、application、infrastructure、ui；shared 的 kernel、ui、infrastructure），不從功能根目錄或 barrel。",
};
// The alias reaches product code only, never node_modules, e2e, or other repo folders.
const PRODUCT_CODE_ONLY = {
  regex: "^@/(?!(features|shared|app)/)",
  message: "@/ 只用來 import 產品程式碼（features、shared、app）；套件用套件名稱 import。",
};
// Inner layers allow only these packages; anything else (UI kits, SDKs, Node) belongs further out.
const ONLY_PURE_PACKAGES = {
  regex: "^(?!(zod|yaml)$)(?!@/)(?!\\.)",
  message: "domain 與 application 只能用 zod、yaml 這類純函式套件；其他套件放到 infrastructure 或 ui。",
};

const IO_GLOBALS = ["fetch", "XMLHttpRequest", "WebSocket", "EventSource", "localStorage", "sessionStorage", "indexedDB"].map(
  (name) => ({ name, message: "網路與儲存走 port，由 infrastructure 實作。" }),
);
const RUNTIME_GLOBALS = ["window", "document", "navigator", "process"].map((name) => ({
  name,
  message: "domain 與 application 不碰執行環境；需要時用 port。",
}));
const IO_PROPERTIES = ["window", "globalThis", "self"].flatMap((object) =>
  ["fetch", "localStorage", "sessionStorage", "indexedDB", "XMLHttpRequest"].map((property) => ({
    object,
    property,
    message: "網路與儲存走 port，由 infrastructure 實作。",
  })),
);

const NO_DYNAMIC_IMPORT = {
  selector: "ImportExpression",
  message: "內層不用動態 import；依賴要寫在檔案開頭，分層規則才看得到。",
};
const NO_DYNAMIC_OUTER_IMPORT = {
  selector: "ImportExpression[source.value=/^(@\\/(features\\/[^/]+|shared)\\/infrastructure|@\\/app|ai$|ai\\/|@ai-sdk\\/)/]",
  message: "畫面不能動態載入 infrastructure、app 或模型套件。",
};
const NO_COMPUTED_IMPORT = {
  selector: "ImportExpression[source.type!='Literal']",
  message: "動態 import 的路徑要寫成固定字串，分層規則才看得到。",
};

const layer = (files, patterns, { syntax = [], globals = [], properties = [] } = {}) => ({
  files,
  ignores: ["**/*.test.ts", "**/*.test.tsx"],
  rules: {
    "@typescript-eslint/no-restricted-imports": ["error", { patterns: [PRODUCT_CODE_ONLY, LAYER_PATH_ONLY, ...patterns] }],
    ...(syntax.length ? { "no-restricted-syntax": ["error", ...syntax] } : {}),
    ...(globals.length ? { "no-restricted-globals": ["error", ...globals] } : {}),
    ...(properties.length ? { "no-restricted-properties": ["error", ...properties] } : {}),
  },
});

const DOMAIN = [PARENT_PATH, ONLY_PURE_PACKAGES, APP, OUTER_THAN_DOMAIN];
const APPLICATION = [PARENT_PATH, ONLY_PURE_PACKAGES, APP, OUTER_THAN_APPLICATION];
const INFRASTRUCTURE = [PARENT_PATH, REACT, APP, UI_FROM_INFRASTRUCTURE];
const UI = [PARENT_PATH, MODEL_SDK, NODE_IO, APP, INFRASTRUCTURE_FROM_UI];

const INNER = {
  syntax: [NO_DYNAMIC_IMPORT],
  globals: [...IO_GLOBALS, ...RUNTIME_GLOBALS],
  properties: IO_PROPERTIES,
};
const OUTER_UI = { syntax: [NO_DYNAMIC_OUTER_IMPORT, NO_COMPUTED_IMPORT], globals: IO_GLOBALS, properties: IO_PROPERTIES };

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
  layer(["features/*/domain/**"], DOMAIN, INNER),
  layer(["features/*/application/**"], APPLICATION, INNER),
  layer(["features/*/infrastructure/**"], INFRASTRUCTURE),
  layer(["features/*/ui/**"], UI, OUTER_UI),
  layer(["shared/kernel/**"], [...DOMAIN, FEATURES], INNER),
  layer(["shared/infrastructure/**"], [...INFRASTRUCTURE, FEATURES]),
  layer(["shared/ui/**"], [...UI, FEATURES], OUTER_UI),
  // app/ may import any layer, but still only through layer folders.
  layer(["app/**"], []),
  {
    // No import cycles anywhere in the product code.
    files: ["app/**", "features/**", "shared/**"],
    rules: { "import/no-cycle": ["error", { ignoreExternal: true }] },
  },
  // A disable comment must name the rule it silences, so it cannot hide an architecture violation.
  comments.recommended,
  {
    rules: {
      "@eslint-community/eslint-comments/no-unlimited-disable": "error",
      "@eslint-community/eslint-comments/disable-enable-pair": ["error", { allowWholeFile: false }],
      // The architecture rules cannot be switched off in a comment.
      "@eslint-community/eslint-comments/no-restricted-disable": [
        "error",
        "@typescript-eslint/no-restricted-imports",
        "no-restricted-syntax",
        "no-restricted-globals",
        "no-restricted-properties",
        "import/no-cycle",
        "@typescript-eslint/no-require-imports",
      ],
    },
  },
];

export default eslintConfig;
