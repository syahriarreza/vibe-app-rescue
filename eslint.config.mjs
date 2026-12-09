import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Raw SQL built from strings is how F-01 (SQL injection) happened. Use the Prisma query API
      // or the tagged-template $queryRaw, which sends values as parameters.
      "no-restricted-syntax": [
        "error",
        {
          selector: "MemberExpression[property.name=/RawUnsafe$/]",
          message: "Unsafe raw SQL is banned (F-01). Use the Prisma query API or the $queryRaw tagged template.",
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
