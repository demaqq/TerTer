import { useCallback, useEffect, useRef, useState } from 'react';
import { apiFetch } from '../utils/apiClient';

/**
 * Posts `body` to `path` and returns the latest result. Changes are sent once they pause, so
 * dragging a slider makes one request rather than one per step. `failed` means `data` is out of date.
 */
export function useServerCalculation<T>(path: string, body: object, initial: T, enabled = true) {
  const [data, setData] = useState<T>(initial);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const startedRef = useRef(false);
  const requestBody = JSON.stringify(body);

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const timer = setTimeout(() => {
      startedRef.current = true;
      apiFetch<T>(path, { method: 'POST', body: requestBody })
        .then(result => {
          if (!active) return;
          setData(result);
          setFailed(false);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    }, startedRef.current ? 250 : 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [path, requestBody, enabled, attempt]);

  const retry = useCallback(() => setAttempt(n => n + 1), []);
  return { data, failed, retry };
}
