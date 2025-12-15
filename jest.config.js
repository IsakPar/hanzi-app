/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/src'],
  testMatch: ['**/__tests__/**/*.test.ts'],
  moduleFileExtensions: ['ts', 'tsx', 'js', 'jsx'],
  transform: {
    '^.+\\.tsx?$': ['ts-jest', {
      tsconfig: {
        // Minimal config for tests
        target: 'ES2020',
        module: 'commonjs',
        esModuleInterop: true,
        strict: true,
        skipLibCheck: true,
        resolveJsonModule: true,
      },
    }],
  },
  // Mock expo modules for unit tests
  moduleNameMapper: {
    '^expo-sqlite$': '<rootDir>/src/services/metrics/__mocks__/expo-sqlite.ts',
    '^expo-crypto$': '<rootDir>/src/services/metrics/__mocks__/expo-crypto.ts',
    '^@react-native-community/netinfo$': '<rootDir>/src/services/metrics/__mocks__/netinfo.ts',
    '^@react-native-async-storage/async-storage$': '<rootDir>/src/services/metrics/__mocks__/async-storage.ts',
  },
};

