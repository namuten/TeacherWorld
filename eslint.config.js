// @ts-check
import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import reactRefresh from 'eslint-plugin-react-refresh';
import tseslint from 'typescript-eslint';

/**
 * Layer boundaries (docs/architecture.md §2). Each layer lists the layers it may import.
 * Cross-layer imports must use the alias barrel (`@/engine`), never deep paths (`@/engine/x`)
 * and never relative paths that escape the layer.
 */
const LAYERS = /** @type {const} */ ({
  contracts: [],
  'content-loader': ['contracts', 'engine'],
  engine: ['contracts'],
  scene: ['engine', 'contracts'],
  ui: [],
  features: ['contracts', 'content-loader', 'engine', 'scene', 'ui'],
  app: ['contracts', 'content-loader', 'engine', 'scene', 'ui', 'features'],
});
const ALL = Object.keys(LAYERS);

/** Packages a pure layer must never touch. */
const FORBIDDEN_PACKAGES = {
  contracts: ['react', 'react-dom', 'three', '@react-three/*', 'gsap', 'zustand', 'zustand/*'],
  engine: ['react', 'react-dom', 'three', 'three/*', '@react-three/*', 'gsap', 'zustand/react', 'react-router'],
  'content-loader': ['react', 'react-dom', 'three', '@react-three/*', 'gsap'],
  scene: ['react-router'],
  ui: ['three', '@react-three/*', 'gsap'],
};

const layerBlocks = ALL.map((layer) => {
  const allowed = new Set([layer, ...LAYERS[layer]]);
  const denied = ALL.filter((l) => !allowed.has(l));
  const others = ALL.filter((l) => l !== layer);
  /** @type {any[]} */
  const patterns = [
    {
      regex: `^(\\.\\./)+(${ALL.join('|')})(/|$)`,
      message: 'Do not escape the layer with relative paths; import another layer via its "@/<layer>" barrel.',
    },
    {
      regex: `^@/(${others.join('|')})/.+`,
      message: 'Import other layers only through their barrel (e.g. "@/engine"), not deep paths.',
    },
  ];
  if (denied.length) {
    patterns.push({
      regex: `^@/(${denied.join('|')})(/|$)`,
      message: `Layer "${layer}" may not import: ${denied.join(', ')} (docs/architecture.md §2).`,
    });
  }
  const pkgs = FORBIDDEN_PACKAGES[/** @type {keyof typeof FORBIDDEN_PACKAGES} */ (layer)];
  if (pkgs) patterns.push({ group: pkgs, message: `Layer "${layer}" must not depend on these packages.` });
  return {
    files: [`src/${layer}/**/*.{ts,tsx}`],
    rules: { 'no-restricted-imports': ['error', { patterns }] },
  };
});

export default tseslint.config(
  {
    ignores: ['dist', 'dist-e2e', 'coverage', 'node_modules', 'playwright-report', 'test-results', 'docs/qa/runs'],
  },
  js.configs.recommended,
  ...tseslint.configs.recommendedTypeChecked,
  {
    languageOptions: {
      ecmaVersion: 2023,
      globals: { ...globals.browser, ...globals.node },
      parserOptions: {
        projectService: { allowDefaultProject: ['eslint.config.js'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      'no-console': ['error', { allow: ['warn', 'error'] }],
      'no-debugger': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
    },
  },
  { files: ['**/*.js'], ...tseslint.configs.disableTypeChecked },
  {
    files: ['src/**/*.tsx'],
    plugins: { 'react-hooks': reactHooks, 'react-refresh': reactRefresh },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  },
  {
    files: ['scripts/**/*.ts'],
    rules: { 'no-console': 'off' },
  },
  ...layerBlocks,
);
