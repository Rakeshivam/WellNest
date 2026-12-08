import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import boundaries from 'eslint-plugin-boundaries';

export default tseslint.config(
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    plugins: {
      boundaries,
    },
    settings: {
      'boundaries/elements': [
        { type: 'common', pattern: 'src/common/**' },
        { type: 'config', pattern: 'src/config/**' },
        { type: 'database', pattern: 'src/database/**' },
        { type: 'redis', pattern: 'src/redis/**' },
        {
          type: 'module-facade',
          pattern: 'src/modules/*/*.{module,service}.ts',
          capture: ['moduleName'],
        },
        {
          type: 'module-internal',
          pattern: 'src/modules/*/**',
          capture: ['moduleName'],
        },
      ],
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      'boundaries/element-types': [
        'error',
        {
          default: 'allow',
          rules: [
            {
              from: [['module-internal'], ['module-facade']],
              disallow: [['module-internal', { moduleName: '!${from.moduleName}' }]],
              message:
                'Cross-module internal imports are forbidden. Import exported *.module.ts or *.service.ts facades only.',
            },
          ],
        },
      ],
    },
  },
  {
    ignores: ['dist/**', 'drizzle/**'],
  },
);
