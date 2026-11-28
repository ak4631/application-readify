// Bound both the network request and JSON decoding. Some mobile connections
// stay open without delivering a response, so every API request needs a deadline.
export async function requestJson(
  url: string,
  options: RequestInit,
  timeoutMs = 12000,
) {
  const controller = new AbortController();
  let timedOut = false;
  const abort = () => controller.abort();
  if (options.signal?.aborted) controller.abort();
  options.signal?.addEventListener('abort', abort);
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    });
    const data = await response.json();
    return { response, data };
  } catch (error) {
    if (timedOut) throw new Error('Connection timed out. Please try again.');
    if (error instanceof SyntaxError)
      throw new Error(
        'The service returned an invalid response. Please try again.',
      );
    throw error;
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', abort);
  }
}
