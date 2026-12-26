const path = require('path');

module.exports = {
  preset: '@react-native/jest-preset',
  moduleNameMapper: {
    '^@adfilter/core$': path.resolve(__dirname, '../../packages/core/src/index.ts'),
    '^react-native-webview$': path.resolve(__dirname, '__mocks__/react-native-webview.tsx'),
  },
  transform: {
    '^.+\\.(js|jsx|ts|tsx)$': [
      'babel-jest',
      { configFile: path.resolve(__dirname, 'babel.config.js') },
    ],
  },
  transformIgnorePatterns: [
    'node_modules/(?!(?:.pnpm/)?((jest-)?react-native|@react-native(-community)?|@adfilter|react-native-safe-area-context))',
  ],
};