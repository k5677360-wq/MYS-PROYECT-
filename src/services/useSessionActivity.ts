import { useEffect } from 'react';
import { UserSession } from '../types';
import { AuthService } from './auth';
import { ApiError } from './api';

const ACTIVITY_INTERVAL_MS = 20_000;
const activityEvents = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'];

export function useSessionActivity(session: UserSession | null, endSession: (notice: string) => void) {
  useEffect(() => {
    if (!session) return;
    const controller = new AbortController();
    const channel = typeof BroadcastChannel === 'undefined' ? undefined : new BroadcastChannel('mys-session-activity');
    const username = session.username;
    let deadline = Date.now() + session.idleRemainingMs;
    let latestActivity = 0;
    let nextRequestAt = 0;
    let inFlight = false;
    let idleTimer: ReturnType<typeof setTimeout>;
    let activityTimer: ReturnType<typeof setTimeout> | undefined;

    const checkDeadline = () => {
      clearTimeout(idleTimer);
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        endSession('Tu sesión se cerró por inactividad. Vuelve a iniciar sesión.');
        return false;
      }
      idleTimer = setTimeout(checkDeadline, remaining);
      return true;
    };

    const scheduleActivity = () => {
      if (activityTimer !== undefined || inFlight) return;
      activityTimer = setTimeout(() => {
        activityTimer = undefined;
        if (!checkDeadline()) return;
        inFlight = true;
        const sentActivity = latestActivity;
        const requestTime = Date.now();
        let retry = false;
        nextRequestAt = requestTime + ACTIVITY_INTERVAL_MS;
        void AuthService.recordActivity(Math.max(0, requestTime - sentActivity), controller.signal)
          .then(remaining => {
            if (controller.signal.aborted) return;
            if (!Number.isFinite(remaining)) return;
            deadline = Math.max(deadline, requestTime + remaining);
            channel?.postMessage({ username, deadline });
            checkDeadline();
          })
          .catch(error => {
            if (!controller.signal.aborted && error instanceof ApiError && error.status === 401) {
              endSession('Tu sesión terminó. Vuelve a iniciar sesión.');
            }
            retry = error instanceof ApiError && error.status === 0;
          })
          .finally(() => {
            inFlight = false;
            if (!controller.signal.aborted && (retry || latestActivity > sentActivity)) scheduleActivity();
          });
      }, Math.max(0, nextRequestAt - Date.now()));
    };

    const recordActivity = (event: Event) => {
      if (!event.isTrusted || document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now >= deadline) { checkDeadline(); return; }
      latestActivity = now;
      scheduleActivity();
    };

    if (channel) channel.onmessage = ({ data }) => {
      if (data?.username === username && Number.isFinite(data.deadline) && data.deadline > deadline) {
        deadline = data.deadline;
        checkDeadline();
      }
    };

    checkDeadline();
    for (const event of activityEvents) window.addEventListener(event, recordActivity, { passive: true, capture: true });
    document.addEventListener('visibilitychange', checkDeadline);
    window.addEventListener('pageshow', checkDeadline);
    return () => {
      controller.abort();
      channel?.close();
      clearTimeout(idleTimer);
      clearTimeout(activityTimer);
      for (const event of activityEvents) window.removeEventListener(event, recordActivity, true);
      document.removeEventListener('visibilitychange', checkDeadline);
      window.removeEventListener('pageshow', checkDeadline);
    };
  }, [session, endSession]);
}
