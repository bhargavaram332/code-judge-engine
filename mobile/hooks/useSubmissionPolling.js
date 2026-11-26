import { useEffect, useRef } from "react";
import { fetchSubmissionStatus } from "../services/api";

const ACTIVE_VERDICTS = new Set(["Pending", "Queued", "Running"]);

/**
 * Polls active submissions every 1.5 seconds until every active submission
 * reaches a final verdict, then stops automatically.
 */
export function useSubmissionPolling(submissions, onUpdateSubmission) {
  const activeIds = submissions
    .filter((s) => ACTIVE_VERDICTS.has(s.verdict))
    .map((s) => s.id);

  const activeKey = activeIds.join(",");
  const callbackRef = useRef(onUpdateSubmission);
  callbackRef.current = onUpdateSubmission;

  useEffect(() => {
    if (!activeKey) {
      return undefined;
    }

    const idsToPoll = activeKey.split(",").filter(Boolean);
    let cancelled = false;

    const timer = setInterval(async () => {
      if (cancelled) return;
      for (const subId of idsToPoll) {
        try {
          const latest = await fetchSubmissionStatus(subId);
          if (!cancelled && callbackRef.current) {
            callbackRef.current(latest);
          }
        } catch {
          // Transient polling errors are ignored until next interval or manual refresh
        }
      }
    }, 1500);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [activeKey]);

  return activeIds.length > 0;
}
