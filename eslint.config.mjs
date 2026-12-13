import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier/flat';
import pluginQuery from '@tanstack/eslint-plugin-query';

const eslintConfig = defineConfig([
    ...nextVitals,
    ...nextTs,
    prettier,
    {
        rules: {
            '@typescript-eslint/no-unused-vars': [
                'warn',
                {
                    argsIgnorePattern: '^_',
                    varsIgnorePattern: '^_',
                },
            ],
        },
        plugins: {
            '@tanstack/query': pluginQuery,
        },
    },
    {
        rules: {
            'no-restricted-syntax': [
                'error',
                {
                    selector:
                        "ImportDeclaration[source.value='react'] > ImportSpecifier[imported.name=/^(useEffect|useLayoutEffect)$/]",
                    message: '改用 useMountEffect 或不用 effect 的寫法',
                },
                {
                    selector:
                        "MemberExpression[object.name='React'][property.name=/^(useEffect|useLayoutEffect)$/]",
                    message: '改用 useMountEffect 或不用 effect 的寫法',
                },
            ],
        },
    },
    {
        files: ['lib/hooks/useMountEffect.ts'],
        rules: {
            'no-restricted-syntax': 'off',
        },
    },
    // Override default ignores of eslint-config-next.
    globalIgnores([
        // Default ignores of eslint-config-next:
        '.next/**',
        'out/**',
        'build/**',
        'next-env.d.ts',
        // Dependencies
        'node_modules/**',
        // Build outputs
        'dist/**',
        // Ignore generated API files from Orval
        'src/lib/api/generated/**',
        // Minified files
        '**/*.min.js',
    ]),
]);

export default eslintConfig;
