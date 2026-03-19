export function isReleasedSQLiteHandleError(error: unknown) {
  return (
    error instanceof Error &&
    error.message.toLowerCase().includes('shared object that was already released')
  );
}
