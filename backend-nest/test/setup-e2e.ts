process.env.NODE_ENV = 'test';
// Never inherit the application's database, including from a developer shell.
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
} else {
  delete process.env.DATABASE_URL;
  if (!expect.getState().testPath?.endsWith('app.e2e-spec.ts')) {
    throw new Error(
      'Set TEST_DATABASE_URL to a disposable migrated PostgreSQL database.',
    );
  }
}

// Match the HTTP entry point's serialization of database IDs.
Object.defineProperty(BigInt.prototype, 'toJSON', {
  configurable: true,
  value(this: bigint) {
    return Number(this);
  },
});
