import js from '@eslint/js';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import prettier from 'eslint-config-prettier';
import { createNodeResolver, importX } from 'eslint-plugin-import-x';
import { defineConfig, globalIgnores } from 'eslint/config';
import ts from 'typescript-eslint';

/** 每一層只能依賴下面的層；規則層不能碰畫面，畫面層不能自己改規則。 */
const forbid = (files, folders, packages = []) => ({
  files,
  rules: {
    'no-restricted-imports': [
      'error',
      {
        patterns: folders.map((f) => ({ group: [`**/${f}/*`], message: `這一層不能依賴 ${f}` })),
        paths: packages,
      },
    ],
  },
});

export default defineConfig(
  globalIgnores(['dist', 'coverage', 'test-results']),
  js.configs.recommended,
  ts.configs.strictTypeChecked,
  ts.configs.stylisticTypeChecked,
  comments.recommended,
  {
    plugins: { 'import-x': importX },
    settings: {
      'import-x/resolver-next': [createNodeResolver({ extensions: ['.ts', '.js'] })],
      'import-x/parsers': { '@typescript-eslint/parser': ['.ts'] },
    },
    languageOptions: { parserOptions: { projectService: true } },
    rules: {
      // 行數與複雜度上限
      'max-lines': ['error', { max: 200, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 40, skipBlankLines: true, skipComments: true }],
      'max-params': ['error', 4],
      'max-depth': ['error', 3],
      'max-nested-callbacks': ['error', 3],
      complexity: ['error', 10],
      // 常見的 bug 來源
      eqeqeq: 'error',
      curly: ['error', 'multi-line'],
      'no-console': 'error',
      'no-param-reassign': 'error',
      'no-shadow': 'off',
      '@typescript-eslint/no-shadow': 'error',
      'default-case-last': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': 'error',
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/consistent-type-imports': 'error',
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      // 模組
      'import-x/no-cycle': 'error',
      'import-x/no-duplicates': 'error',
      'import-x/no-default-export': 'error',
      // 不能偷偷關掉檢查
      '@eslint-community/eslint-comments/no-use': 'error',
    },
  },
  {
    files: ['src/rules/**', 'src/ai/**'],
    rules: {
      'no-magic-numbers': 'off',
      '@typescript-eslint/no-magic-numbers': [
        'error',
        {
          ignore: [-4, -3, -2, -1, 0, 1, 2, 3, 4],
          ignoreEnums: true,
          ignoreReadonlyClassProperties: true,
        },
      ],
      'no-restricted-globals': ['error', 'window', 'document', 'localStorage', 'setTimeout'],
      'no-restricted-properties': [
        'error',
        { object: 'Math', property: 'random', message: '用傳進來的亂數，測試才能重現' },
      ],
    },
  },
  forbid(['src/rules/**'], ['ai', 'app', 'scene', 'art', 'ui'], ['three']),
  forbid(['src/street/**'], ['ai', 'app', 'scene', 'art', 'ui', 'rules'], ['three']),
  forbid(['src/ai/**'], ['app', 'scene', 'art', 'ui'], ['three']),
  forbid(['src/art/**'], ['ai', 'app', 'scene', 'ui'], ['three']),
  forbid(['src/ui/**'], ['ai', 'app', 'scene'], ['three']),
  forbid(['src/scene/**'], ['ai', 'app', 'ui']),
  { files: ['*.config.{ts,js}'], rules: { 'import-x/no-default-export': 'off' } },
  {
    files: ['**/*.js'],
    extends: [ts.configs.disableTypeChecked],
    rules: { '@typescript-eslint/explicit-module-boundary-types': 'off' },
  },
  {
    files: ['tests/**', 'e2e/**'],
    rules: { 'max-lines-per-function': 'off', 'max-nested-callbacks': 'off' },
  },
  { files: ['scripts/**'], rules: { 'no-console': 'off' } },
  prettier,
);
