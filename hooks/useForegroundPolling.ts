import { useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

// One request at a time, only while this screen is visible and the app active.
// The next delay starts after completion, avoiding overlapping interval calls.
export function useForegroundPolling(
  load: (isCurrent: () => boolean) => Promise<void | number> | void,
  interval: number,
  enabled = true,
  refreshKey = '',
) {
  const latest = useRef(load);
  latest.current = load;
  const running = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      let active = true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      let appState = AppState.currentState;
      const visible = () =>
        active && appState !== 'background' && appState !== 'inactive';
      const schedule = (delay = interval) => {
        clearTimeout(timer);
        if (visible()) timer = setTimeout(run, delay);
      };
      const run = async () => {
        if (!visible()) return;
        if (running.current) {
          schedule();
          return;
        }
        running.current = true;
        let delay = interval;
        try {
          const next = await latest.current(visible);
          if (typeof next === 'number') delay = next;
        } catch {
          /* Each loader owns its error UI; polling can retry later. */
        } finally {
          running.current = false;
          schedule(delay);
        }
      };
      const listener = AppState.addEventListener('change', state => {
        appState = state;
        clearTimeout(timer);
        if (state === 'active') run();
      });
      run();
      return () => {
        active = false;
        clearTimeout(timer);
        listener.remove();
      };
      // A changed eligibility key must restart the focused poll immediately.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [interval, enabled, refreshKey]),
  );
}
