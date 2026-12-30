import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Shared clipboard helper with automatic reset timer and proper unmount cleanup.
 */
export function useCopyFeedback(resetMs = 1600) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const copyText = useCallback(
    async (key: string, text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        if (timerRef.current !== null) {
          window.clearTimeout(timerRef.current);
        }
        timerRef.current = window.setTimeout(() => {
          setCopiedKey(null);
          timerRef.current = null;
        }, resetMs);
      } catch {
        // Clipboard permission unavailable
      }
    },
    [resetMs]
  );

  return { copiedKey, copyText };
}
