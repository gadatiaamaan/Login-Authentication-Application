import js from '@eslint/js';
import hooks from 'eslint-plugin-react-hooks';
import globals from 'globals';

export default [
  { ignores: ['dist'] },
  js.configs.recommended,
  { languageOptions: { globals: globals.node } },
  // Parts of the browser tests run inside the page
  { files: ['tests/browser.js'], languageOptions: { globals: globals.browser } },
  {
    files: ['client/**/*.{js,jsx}'],
    ...hooks.configs.flat.recommended,
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
];
