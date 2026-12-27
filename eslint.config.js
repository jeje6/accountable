import js from '@eslint/js'
import prettier from 'eslint-config-prettier'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import reactHooks from 'eslint-plugin-react-hooks'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

const NO_ROLE_CHANGE = 'jsx-a11y/no-interactive-element-to-noninteractive-role'
const [severity, allowed] = jsxA11y.flatConfigs.recommended.rules[NO_ROLE_CHANGE]

export default defineConfig([
  globalIgnores(['**/dist/', '**/coverage/']),
  {
    files: ['frontend/**/*.{ts,tsx}'],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      jsxA11y.flatConfigs.recommended,
      // En dernier : laisse la mise en forme à Prettier.
      prettier,
    ],
    linterOptions: { reportUnusedDisableDirectives: 'error' },
    rules: {
      complexity: ['error', 15],
      // Seul ajout à la règle recommandée : les rôles explicites de DataTable, voulus
      // parce que le CSS des petits écrans peut retirer au tableau son sens.
      [NO_ROLE_CHANGE]: [severity, { ...allowed, td: ['cell'] }],
    },
  },
])
