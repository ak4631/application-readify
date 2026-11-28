import { requestJson } from '../lib/requestJson';
const request = jest.fn();
beforeEach(() => {
  globalThis.fetch = request;
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
  jest.clearAllMocks();
});
test('aborts a stalled request and returns a retryable error', async () => {
  request.mockImplementation(
    (_url, options) =>
      new Promise((_resolve, reject) =>
        options.signal.addEventListener('abort', () =>
          reject(new Error('aborted')),
        ),
      ),
  );
  const result = requestJson('https://example.test', {}, 100);
  const rejection = result.catch(error => error);
  await jest.advanceTimersByTimeAsync(100);
  expect((await rejection).message).toContain('Connection timed out');
});
test('reports an invalid JSON response without exposing HTML', async () => {
  request.mockResolvedValue({
    json: async () => {
      throw new SyntaxError('Unexpected <html>');
    },
  });
  await expect(requestJson('https://example.test', {})).rejects.toThrow(
    'invalid response',
  );
  expect(jest.getTimerCount()).toBe(0);
});

test('honors caller cancellation without reporting it as a timeout', async () => {
  request.mockImplementation(
    (_url, options) =>
      new Promise((_resolve, reject) =>
        options.signal.addEventListener('abort', () => {
          const error = new Error('cancelled');
          error.name = 'AbortError';
          reject(error);
        }),
      ),
  );
  const controller = new AbortController();
  const result = requestJson('https://example.test', {
    signal: controller.signal,
  }).catch(error => error);
  controller.abort();
  expect((await result).name).toBe('AbortError');
  expect(jest.getTimerCount()).toBe(0);
});
