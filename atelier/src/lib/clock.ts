import { useSyncExternalStore } from 'react';
import type { PomodoroState } from '@/types';
import { getRemainingMs } from '@/lib/pomodoro';

let nowMs = Date.now();
const listeners = new Set<() => void>();
let timerId: number | null = null;
let currentIntervalMs = 1000;

function emit(): void {
  nowMs = Date.now();
  for (const fn of listeners) fn();
}

function startTimer(intervalMs: number): void {
  if (timerId !== null) window.clearInterval(timerId);
  currentIntervalMs = intervalMs;
  timerId = window.setInterval(emit, intervalMs);
}

export function setClockCadence(fast: boolean): void {
  const desired = fast ? 250 : 1000;
  if (listeners.size === 0) {
    currentIntervalMs = desired;
    return;
  }
  if (desired !== currentIntervalMs || timerId === null) {
    startTimer(desired);
  }
}

export function syncClockNow(ts = Date.now()): void {
  nowMs = ts;
  for (const fn of listeners) fn();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (timerId === null) {
    nowMs = Date.now();
    startTimer(currentIntervalMs);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
  };
}

function getSnapshot(): number {
  return nowMs;
}

export function useNowMs(): number {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

export function useRemainingMs(pomo: PomodoroState): number {
  const now = useNowMs();
  return getRemainingMs(pomo, now);
}
