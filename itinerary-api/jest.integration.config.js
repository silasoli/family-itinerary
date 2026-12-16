/** @type {import('jest').Config} */
module.exports = {
  displayName: 'integration-tests',
  rootDir: './',
  testMatch: ['**/tests/integration/**/*.int.spec.ts'],
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleFileExtensions: ['js', 'json', 'ts'],
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.module.ts',
    '!src/**/*.entity.ts',
    '!src/main.ts',
    '!src/**/index.ts',
    '!src/**/dto/**',
    '!src/**/common/**',
    '!src/**/auth/decorators/**',
  ],
  coverageDirectory: './coverage/integration',
  coverageReporters: ['text', 'lcov', 'clover', 'html'],
  clearMocks: true,
  verbose: true,
  detectOpenHandles: true,
  forceExit: true,
};
