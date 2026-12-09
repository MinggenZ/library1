import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { OperationType, handleFirestoreError } from '../lib/firestoreError.js';

const LIBRARIES_COLLECTION = 'libraries';
const MUSIC_SUBCOLLECTION = 'musicTracks';
const ALLOWED_PROVIDERS = ['url', 'youtube', 'spotify', 'soundcloud'];

function getMusicCollectionRef(userId) {
  return collection(db, LIBRARIES_COLLECTION, userId, MUSIC_SUBCOLLECTION);
}

function formatTimestamp(ts) {
  if (!ts) return new Date().toISOString();
  if (typeof ts.toDate === 'function') {
    return ts.toDate().toISOString();
  }
  return new Date().toISOString();
}

function sanitizeMusicTrackPayload(payload, userId) {
  const kind = payload.kind === 'embed' ? 'embed' : 'audio';
  const provider = ALLOWED_PROVIDERS.includes(payload.provider) ? payload.provider : 'url';
  const title = String(payload.title || '').trim().slice(0, 150) || 'Nhạc trực tuyến';
  const sourceUrl = String(payload.sourceUrl || '').trim().slice(0, 1000);
  const embedUrl =
    kind === 'embed' ? String(payload.embedUrl || '').trim().slice(0, 1000) : '';
  const audioUrl =
    kind === 'audio' ? String(payload.audioUrl || '').trim().slice(0, 1000) : '';

  return {
    ownerId: userId,
    kind,
    provider,
    title,
    sourceUrl,
    embedUrl,
    audioUrl,
  };
}

/**
 * Lắng nghe danh sách link nhạc đã đồng bộ của người dùng trên Firestore.
 */
export function subscribeMusicTracks(userId, onData, onError) {
  if (!userId) {
    onData([]);
    return () => {};
  }

  const path = `${LIBRARIES_COLLECTION}/${userId}/${MUSIC_SUBCOLLECTION}`;
  const q = query(
    getMusicCollectionRef(userId),
    where('ownerId', '==', userId),
    limit(100)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: data.ownerId || userId,
            kind: data.kind === 'embed' ? 'embed' : 'audio',
            provider: data.provider || 'url',
            title: data.title || 'Nhạc trực tuyến',
            sourceUrl: data.sourceUrl || '',
            embedUrl: data.embedUrl || '',
            audioUrl: data.audioUrl || '',
            isSynced: true,
            createdAt: formatTimestamp(data.createdAt),
          };
        })
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

/**
 * Lưu một đường dẫn nhạc mới lên Firestore để tự đồng bộ giữa máy tính và điện thoại.
 */
export async function createFirestoreMusicTrack(userId, payload) {
  const path = `${LIBRARIES_COLLECTION}/${userId}/${MUSIC_SUBCOLLECTION}`;
  const cleanData = sanitizeMusicTrackPayload(payload, userId);

  try {
    const docRef = await addDoc(getMusicCollectionRef(userId), {
      ...cleanData,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return docRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return '';
  }
}

/**
 * Xóa một bài nhạc đã đồng bộ khỏi Firestore.
 */
export async function deleteFirestoreMusicTrack(userId, trackId) {
  const path = `${LIBRARIES_COLLECTION}/${userId}/${MUSIC_SUBCOLLECTION}/${trackId}`;
  try {
    await deleteDoc(doc(db, LIBRARIES_COLLECTION, userId, MUSIC_SUBCOLLECTION, trackId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Xóa toàn bộ link nhạc đã đồng bộ của người dùng khỏi Firestore.
 */
export async function clearFirestoreMusicTracks(userId, trackIds) {
  if (!Array.isArray(trackIds) || trackIds.length === 0) return;
  const path = `${LIBRARIES_COLLECTION}/${userId}/${MUSIC_SUBCOLLECTION}`;

  try {
    for (let i = 0; i < trackIds.length; i += 400) {
      const chunk = trackIds.slice(i, i + 400);
      const batch = writeBatch(db);
      for (const trackId of chunk) {
        batch.delete(doc(db, LIBRARIES_COLLECTION, userId, MUSIC_SUBCOLLECTION, trackId));
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/**
 * Chuyển các link nhạc cũ từng lưu tạm trong localStorage lên Firestore một lần duy nhất.
 */
export async function migrateLegacyMusicLinks(userId, legacyLinkTracks) {
  if (!userId) return false;
  const flagKey = `music_links_migrated_v1_${userId}`;
  try {
    if (localStorage.getItem(flagKey) === '1') {
      return false;
    }
  } catch {
    // Bỏ qua lỗi đọc localStorage
  }

  const candidates = (Array.isArray(legacyLinkTracks) ? legacyLinkTracks : []).filter(
    (item) => item && item.provider !== 'file' && item.sourceUrl
  );

  if (candidates.length === 0) {
    try {
      localStorage.setItem(flagKey, '1');
    } catch {
      // Bỏ qua lỗi ghi localStorage
    }
    return false;
  }

  const path = `${LIBRARIES_COLLECTION}/${userId}/${MUSIC_SUBCOLLECTION}`;
  try {
    const musicRef = getMusicCollectionRef(userId);
    const limited = candidates.slice(0, 50);
    const batch = writeBatch(db);

    for (const item of limited) {
      const docRef = doc(musicRef);
      batch.set(docRef, {
        ...sanitizeMusicTrackPayload(item, userId),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
    try {
      localStorage.setItem(flagKey, '1');
    } catch {
      // Bỏ qua lỗi ghi localStorage
    }
    return true;
  } catch (error) {
    console.warn('Không thể chuyển link nhạc cũ lên Firestore:', error);
    return false;
  }
}
