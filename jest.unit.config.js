/** @type {import('jest').Config} */
module.exports = {
  displayName: 'unit-tests',
  rootDir: './',
  testMatch: ['**/tests/unit/**/*.unit.spec.ts'],
  // Claude Code keeps git worktrees here: whole copies of the project, whose
  // tests would run again and whose package.json would clash with this one.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/.claude/worktrees/'],
  modulePathIgnorePatterns: ['<rootDir>/.claude/worktrees/'],
  preset: 'ts-jest',
  testEnvironment: 'node',
  moduleFileExtensions: ['js', 'json', 'ts'],
  transform: {
    '^.+\\.(t|j)s$': 'ts-jest',
  },
  collectCoverageFrom: [
    'src/**/*.ts',
    '!src/**/*.module.ts',
    '!src/**/constants/**',
    '!src/**/*.entity.ts',
    '!src/main.ts',
    '!src/**/index.ts',
    '!src/**/dto/**',
    '!src/**/common/**',
    '!src/**/auth/decorators/**',
    '!src/**/interfaces/**',
  ],
  coverageDirectory: './coverage/unit',
  coverageReporters: ['text', 'lcov', 'clover', 'html'],
  clearMocks: true,
  verbose: true,
  detectOpenHandles: true,
  forceExit: true,
};
