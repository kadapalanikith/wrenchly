// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
  },
  {
    rules: {
      // Apostrophes in React Native <Text> are plain text, not HTML entities.
      'react/no-unescaped-entities': 'off',
    },
  },
]);
