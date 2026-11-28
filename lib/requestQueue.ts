// Bound expensive per-date availability calculations instead of launching
// the entire calendar in parallel. Superseded batches never start more work.
export async function mapLimited<T, R>(
  values: T[],
  concurrency: number,
  signal: AbortSignal,
  load: (value: T) => Promise<R>,
): Promise<R[]> {
  const result: R[] = new Array(values.length);
  let next = 0;
  let failed = false;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, values.length) }, async () => {
      while (!failed && next < values.length) {
        if (signal.aborted) {
          const error = new Error('Request cancelled');
          error.name = 'AbortError';
          throw error;
        }
        const index = next++;
        try {
          result[index] = await load(values[index]);
        } catch (error) {
          failed = true;
          throw error;
        }
      }
    }),
  );
  return result;
}
