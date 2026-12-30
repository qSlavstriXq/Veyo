import js from '@eslint/js'
import ts from 'typescript-eslint'
import hooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
export default [
{ignores:['dist/**','test-results/**','playwright-report/**']},
js.configs.recommended,...ts.configs.recommended,
{files:['src/**/*.tsx'],...hooks.configs.flat.recommended},
{files:['scripts/*.mjs'],languageOptions:{globals:globals.node}},
{files:['scripts/sw.js'],languageOptions:{globals:globals.serviceworker}}
]