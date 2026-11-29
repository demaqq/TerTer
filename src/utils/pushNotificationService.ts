import { DEFAULT_LOCAL_AVATAR } from '../data/mockData';

/**
 * Web Push Notification & Sound Chime Service
 * Handles native Browser Web Push (Notification API), Web Audio chime sounds,
 * and Ethiopian telecom push alert formatting.
 */

export type PushPermissionStatus = 'default' | 'granted' | 'denied' | 'unsupported';

export interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  tag?: string;
  badge?: string;
  data?: Record<string, any>;
}

let audioContextInstance: AudioContext | null = null;

export const isPushSupported = (): boolean => {
  return typeof window !== 'undefined' && 'Notification' in window;
};

export const getPushPermissionStatus = (): PushPermissionStatus => {
  if (!isPushSupported()) return 'unsupported';
  return Notification.permission as PushPermissionStatus;
};

export const requestPushPermission = async (): Promise<PushPermissionStatus> => {
  if (!isPushSupported()) return 'unsupported';
  // Only prompt once; re-asking after the user decided is ignored by browsers anyway.
  if (Notification.permission !== 'default') return Notification.permission as PushPermissionStatus;
  try {
    const permission = await Notification.requestPermission();
    return permission as PushPermissionStatus;
  } catch (err) {
    console.warn('Error requesting notification permission:', err);
    return 'denied';
  }
};

/**
 * Synthesizes a high-fidelity notification chime using Web Audio API
 */
export const playNotificationSound = (type: 'commission' | 'delivery' | 'lead' | 'standard' = 'standard') => {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    let ctx = audioContextInstance;
    if (!ctx || ctx.state === 'closed') {
      ctx = new AudioCtx();
      audioContextInstance = ctx;
    }
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    if (type === 'commission') {
      // Upbeat 3-chord cash chime (C6 -> E6 -> G6)
      const notes = [1046.50, 1318.51, 1567.98];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.08);
        gain.gain.setValueAtTime(0.15, ctx.currentTime + idx * 0.08);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.08 + 0.35);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.08);
        osc.stop(ctx.currentTime + idx * 0.08 + 0.35);
      });
    } else if (type === 'delivery') {
      // 2-tone doorbell / moto alert (A5 -> D6)
      const notes = [880.00, 1174.66];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, ctx.currentTime + idx * 0.12);
        gain.gain.setValueAtTime(0.12, ctx.currentTime + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.12 + 0.4);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.12);
        osc.stop(ctx.currentTime + idx * 0.12 + 0.4);
      });
    } else {
      // Standard pleasant bell chime
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12); // A5
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    }
  } catch (e) {
    // Audio context may be restricted before user interaction
  }
};

/**
 * Dispatches a native browser desktop/mobile push notification
 */
export const dispatchWebPushNotification = (payload: PushPayload) => {
  if (!isPushSupported()) return false;
  if (Notification.permission === 'granted') {
    try {
      const notif = new Notification(payload.title, {
        body: payload.body,
        icon: payload.icon || DEFAULT_LOCAL_AVATAR,
        badge: payload.badge || payload.icon || DEFAULT_LOCAL_AVATAR,
        tag: payload.tag || 'nexus-alert-' + Date.now(),
        data: payload.data
      });

      // Auto close after 7 seconds
      setTimeout(() => {
        try {
          notif.close();
        } catch (e) {}
      }, 7000);

      return true;
    } catch (e) {
      console.warn('Native push dispatch failed (e.g., service worker required in some browsers):', e);
      return false;
    }
  }
  return false;
};


