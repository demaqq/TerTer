import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { doc, setDoc, getDoc, getDocs, collection, query, orderBy, limit } from 'firebase/firestore';
import { apiFetch } from './apiClient';

export interface NetworkSnapshotData {
  id: string;
  userId: string;
  dateKey: string;
  timestamp: string;
  availableCash: number;
  escrowCash: number;
  lifetimeEarned: number;
  personalPV: number;
  groupGV: number;
  directReferrals: number;
  totalDownlines: number;
  taxWithheldYTD: number;
  taxRatePercent: number;
  snapshotHash: string;
  backupType: 'automated_daily' | 'manual_recovery';
}

export async function checkAndTriggerAutomatedDailySnapshot(
  userId: string,
  state: {
    availableCash: number;
    escrowCash: number;
    lifetimeEarned: number;
    personalPV: number;
    groupGV: number;
    directReferrals: number;
    totalDownlines: number;
    taxWithheldYTD: number;
    taxRatePercent: number;
  }
): Promise<{ saved: boolean; snapshot: NetworkSnapshotData | null }> {
  if (!userId) return { saved: false, snapshot: null };

  const todayKey = new Date().toISOString().split('T')[0];

  let snapshotHash = '';
  let signedTimestamp = new Date().toISOString();
  try {
    const signed = await apiFetch<{ snapshotHash: string; signedAt: string }>('/api/snapshots/sign', {
      method: 'POST',
      body: JSON.stringify({
        userId,
        dateKey: todayKey,
        state,
      }),
    });
    snapshotHash = signed.snapshotHash;
    signedTimestamp = signed.signedAt || signedTimestamp;
  } catch {
    return { saved: false, snapshot: null };
  }

  const snapshotPayload: NetworkSnapshotData = {
    id: todayKey,
    userId,
    dateKey: todayKey,
    timestamp: signedTimestamp.slice(0, 64),
    availableCash: Math.max(0, state.availableCash),
    escrowCash: Math.max(0, state.escrowCash),
    lifetimeEarned: Math.max(0, state.lifetimeEarned),
    personalPV: Math.max(0, state.personalPV),
    groupGV: Math.max(0, state.groupGV),
    directReferrals: Math.max(0, state.directReferrals),
    totalDownlines: Math.max(0, state.totalDownlines),
    taxWithheldYTD: Math.max(0, state.taxWithheldYTD),
    taxRatePercent: Math.min(100, Math.max(0, state.taxRatePercent)),
    snapshotHash: snapshotHash.slice(0, 128),
    backupType: 'automated_daily',
  };

  // Only execute Firestore write when user is authenticated with verified email, matching UID, and parent profile doc exists
  if (auth.currentUser && auth.currentUser.uid === userId && auth.currentUser.emailVerified) {
    const userDocRef = doc(db, 'users', userId);
    const snapshotRef = doc(db, 'users', userId, 'snapshots', todayKey);
    try {
      const userDoc = await getDoc(userDocRef);
      if (!userDoc.exists()) {
        return { saved: false, snapshot: null };
      }
      const existingSnap = await getDoc(snapshotRef);
      if (existingSnap.exists()) {
        return { saved: false, snapshot: existingSnap.data() as NetworkSnapshotData };
      }
      await setDoc(snapshotRef, snapshotPayload);
      return { saved: true, snapshot: snapshotPayload };
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${userId}/snapshots/${todayKey}`);
      return { saved: false, snapshot: null };
    }
  } else {
    // Local storage fallback for offline / guest demo sessions
    try {
      const localKey = `nexus_snapshots_${userId}`;
      const existing = localStorage.getItem(localKey);
      const rawParsed = existing ? JSON.parse(existing) : [];
      const parsed: NetworkSnapshotData[] = Array.isArray(rawParsed) ? rawParsed : [];
      if (!parsed.some(s => s && s.dateKey === todayKey)) {
        parsed.unshift(snapshotPayload);
        localStorage.setItem(localKey, JSON.stringify(parsed.slice(0, 10)));
        return { saved: true, snapshot: snapshotPayload };
      }
      return { saved: false, snapshot: parsed.find(s => s && s.dateKey === todayKey) || snapshotPayload };
    } catch {
      return { saved: true, snapshot: snapshotPayload };
    }
  }
}

export async function fetchUserSnapshots(userId: string): Promise<NetworkSnapshotData[]> {
  if (!userId) return [];
  if (auth.currentUser && auth.currentUser.uid === userId && auth.currentUser.emailVerified) {
    try {
      const q = query(collection(db, 'users', userId, 'snapshots'), orderBy('timestamp', 'desc'), limit(10));
      const querySnapshot = await getDocs(q);
      const snapshots: NetworkSnapshotData[] = [];
      querySnapshot.forEach((d) => {
        snapshots.push(d.data() as NetworkSnapshotData);
      });
      return snapshots;
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, `users/${userId}/snapshots`);
      return [];
    }
  } else {
    try {
      const localKey = `nexus_snapshots_${userId}`;
      const existing = localStorage.getItem(localKey);
      const rawParsed = existing ? JSON.parse(existing) : [];
      return Array.isArray(rawParsed) ? (rawParsed as NetworkSnapshotData[]) : [];
    } catch {
      return [];
    }
  }
}
