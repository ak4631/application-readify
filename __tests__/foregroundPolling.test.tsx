import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { useForegroundPolling } from '../hooks/useForegroundPolling';
let mockFocused = true;
let mockListener: (state: string) => void;
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (callback: () => unknown) =>
    require('react').useEffect(
      () => (mockFocused ? callback() : undefined),
      [callback, mockFocused],
    ),
}));
jest.mock('react-native', () => ({
  AppState: {
    currentState: 'active',
    addEventListener: jest.fn((_event, callback) => {
      mockListener = callback;
      return { remove: jest.fn() };
    }),
  },
}));
function Probe({ load }: { load: () => Promise<void | number> }) {
  useForegroundPolling(load, 1000);
  return null;
}
beforeEach(() => {
  jest.useFakeTimers();
  mockFocused = true;
});
afterEach(() => {
  jest.useRealTimers();
});
test('does not overlap slow requests and pauses on blur and background', async () => {
  let finish!: () => void;
  const load = jest
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<void>(resolve => {
          finish = resolve;
        }),
    )
    .mockResolvedValue(undefined);
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<Probe load={load} />);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(4000);
  });
  expect(load).toHaveBeenCalledTimes(1);
  await act(async () => {
    finish();
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(1000);
  });
  expect(load).toHaveBeenCalledTimes(2);
  mockFocused = false;
  await act(async () => {
    screen.update(<Probe load={load} />);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(3000);
  });
  expect(load).toHaveBeenCalledTimes(2);
  mockFocused = true;
  await act(async () => {
    screen.update(<Probe load={load} />);
  });
  expect(load).toHaveBeenCalledTimes(3);
  await act(async () => {
    mockListener('background');
    await jest.advanceTimersByTimeAsync(5000);
  });
  expect(load).toHaveBeenCalledTimes(3);
  await act(async () => {
    mockListener('active');
  });
  expect(load).toHaveBeenCalledTimes(4);
  await act(async () => screen.unmount());
  await act(async () => {
    await jest.advanceTimersByTimeAsync(5000);
  });
  expect(load).toHaveBeenCalledTimes(4);
});
test('respects a loader backoff before retrying', async () => {
  const load = jest.fn(async () => 4000);
  let screen!: Renderer.ReactTestRenderer;
  await act(async () => {
    screen = Renderer.create(<Probe load={load} />);
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(3999);
  });
  expect(load).toHaveBeenCalledTimes(1);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(1);
  });
  expect(load).toHaveBeenCalledTimes(2);
  await act(async () => screen.unmount());
});
