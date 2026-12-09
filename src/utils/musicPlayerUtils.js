/**
 * Tiện ích xử lý link nhạc (YouTube, Spotify, SoundCloud, link âm thanh trực tiếp)
 * và lưu trữ tệp nhạc tải lên cục bộ bằng IndexedDB để vừa xem thư viện vừa nghe nhạc liên tục.
 */

const PLAYLIST_STORAGE_KEY = 'library_music_playlist_v1';
const ACTIVE_TRACK_STORAGE_KEY = 'library_music_active_id_v1';
const DB_NAME = 'library_music_db_v1';
const STORE_NAME = 'audio_files';

export const PROVIDER_LABELS = {
  file: 'Tệp trên máy',
  url: 'Link âm thanh',
  youtube: 'YouTube',
  spotify: 'Spotify',
  soundcloud: 'SoundCloud',
};

/**
 * Định dạng giây sang mm:ss hoặc hh:mm:ss để hiển thị thời lượng phát nhạc.
 */
export function formatAudioTime(seconds) {
  const num = Number(seconds);
  if (!Number.isFinite(num) || num < 0) return '00:00';
  const total = Math.floor(num);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${hrs}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

/**
 * Rút gọn tên bài hát mặc định từ tên tệp (bỏ phần đuôi mở rộng).
 */
export function stripFileExtension(filename) {
  return String(filename || '')
    .replace(/\.[a-zA-Z0-9]{2,6}$/, '')
    .trim();
}

/**
 * Phân tích link nhạc người dùng dán vào thành định dạng phát phù hợp.
 */
export function parseMusicLink(rawUrl, customTitle = '') {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    throw new Error('Vui lòng dán đường dẫn nhạc hoặc video YouTube.');
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('Đường dẫn không hợp lệ. Vui lòng bắt đầu bằng https:// hoặc http://');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Chỉ hỗ trợ đường dẫn http:// hoặc https://.');
  }

  if (parsed.href.length > 1000) {
    throw new Error('Đường dẫn quá dài (tối đa 1000 ký tự).');
  }

  const host = parsed.hostname.toLowerCase();
  const cleanCustomTitle = String(customTitle || '').trim().slice(0, 120);

  // 1. YouTube / YouTube Music
  if (
    host === 'youtu.be' ||
    host.endsWith('.youtube.com') ||
    host === 'youtube.com' ||
    host === 'youtube-nocookie.com'
  ) {
    let videoId = '';
    const listId = parsed.searchParams.get('list') || '';
    const safeListId = /^[a-zA-Z0-9_-]+$/.test(listId) ? listId : '';

    if (host === 'youtu.be') {
      videoId = parsed.pathname.split('/').filter(Boolean)[0] || '';
    } else if (parsed.pathname.startsWith('/shorts/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else if (parsed.pathname.startsWith('/live/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else if (parsed.pathname.startsWith('/embed/')) {
      videoId = parsed.pathname.split('/')[2] || '';
    } else {
      videoId = parsed.searchParams.get('v') || '';
    }

    const safeVideoId = /^[a-zA-Z0-9_-]{11}$/.test(videoId) ? videoId : '';

    if (safeVideoId) {
      const embedUrl = `https://www.youtube-nocookie.com/embed/${safeVideoId}?autoplay=1&rel=0&playsinline=1${
        safeListId ? `&list=${encodeURIComponent(safeListId)}` : ''
      }`;
      return {
        kind: 'embed',
        provider: 'youtube',
        title: cleanCustomTitle || 'Nhạc YouTube',
        sourceUrl: parsed.href,
        embedUrl,
      };
    }

    if (safeListId) {
      const embedUrl = `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(
        safeListId
      )}&autoplay=1&rel=0`;
      return {
        kind: 'embed',
        provider: 'youtube',
        title: cleanCustomTitle || 'Danh sách phát YouTube',
        sourceUrl: parsed.href,
        embedUrl,
      };
    }

    throw new Error('Không tìm thấy mã video YouTube trong đường dẫn này.');
  }

  // 2. Spotify
  if (host === 'open.spotify.com') {
    const match = parsed.pathname.match(
      /^(?:\/intl-[a-z-]+)?\/(track|album|playlist|episode)\/([a-zA-Z0-9]+)/
    );
    if (match) {
      const [, type, id] = match;
      return {
        kind: 'embed',
        provider: 'spotify',
        title: cleanCustomTitle || 'Nhạc Spotify',
        sourceUrl: parsed.href,
        embedUrl: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator`,
      };
    }
    throw new Error('Link Spotify cần trỏ tới một bài hát, album hoặc playlist cụ thể.');
  }

  // 3. SoundCloud
  if (
    host === 'soundcloud.com' ||
    host === 'www.soundcloud.com' ||
    host === 'm.soundcloud.com'
  ) {
    const embedUrl = `https://w.soundcloud.com/player/?url=${encodeURIComponent(
      parsed.href
    )}&color=%231e4d3b&auto_play=true&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`;
    const slug = parsed.pathname.split('/').filter(Boolean).pop() || '';
    const prettySlug = slug ? decodeURIComponent(slug).replace(/[-_]+/g, ' ') : 'Nhạc SoundCloud';
    return {
      kind: 'embed',
      provider: 'soundcloud',
      title: cleanCustomTitle || prettySlug,
      sourceUrl: parsed.href,
      embedUrl,
    };
  }

  // 4. Link tệp âm thanh hoặc luồng phát trực tiếp (.mp3, .m4a, .ogg, .wav, radio stream...)
  const lastSegment = parsed.pathname.split('/').filter(Boolean).pop() || '';
  let fallbackTitle = parsed.hostname.replace(/^www\./, '');
  if (lastSegment) {
    try {
      fallbackTitle = stripFileExtension(decodeURIComponent(lastSegment)) || fallbackTitle;
    } catch {
      fallbackTitle = stripFileExtension(lastSegment) || fallbackTitle;
    }
  }

  return {
    kind: 'audio',
    provider: 'url',
    title: cleanCustomTitle || fallbackTitle,
    sourceUrl: parsed.href,
    audioUrl: parsed.href,
  };
}

/**
 * Đọc toàn bộ danh sách cũ trong localStorage (dùng để tách tệp trên máy và chuyển link cũ lên Firestore).
 */
export function loadSavedPlaylist() {
  try {
    const raw = localStorage.getItem(PLAYLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Chỉ đọc danh sách tệp nhạc cục bộ (provider === 'file') lưu trên thiết bị hiện tại.
 */
export function loadLocalFileTracks() {
  return loadSavedPlaylist().filter((item) => item && item.provider === 'file');
}

export function savePlaylistMetadata(tracks) {
  try {
    const localOnly = (Array.isArray(tracks) ? tracks : []).filter(
      (item) => item && item.provider === 'file'
    );
    localStorage.setItem(PLAYLIST_STORAGE_KEY, JSON.stringify(localOnly));
  } catch {
    // Bỏ qua lỗi ghi localStorage
  }
}

export function loadActiveTrackId() {
  try {
    return localStorage.getItem(ACTIVE_TRACK_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveActiveTrackId(trackId) {
  try {
    if (trackId) {
      localStorage.setItem(ACTIVE_TRACK_STORAGE_KEY, trackId);
    } else {
      localStorage.removeItem(ACTIVE_TRACK_STORAGE_KEY);
    }
  } catch {
    // Bỏ qua lỗi ghi localStorage
  }
}

/* ================= INDEXEDDB CHO TỆP NHẠC TẢI LÊN ================= */

function openMusicDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Trình duyệt không hỗ trợ lưu trữ tệp nhạc ngoại tuyến.'));
      return;
    }

    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Không thể mở bộ nhớ nhạc.'));
  });
}

export async function saveUploadedAudioBlob(trackId, file) {
  const db = await openMusicDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put({
      id: trackId,
      blob: file,
      mimeType: file.type || 'audio/mpeg',
      size: file.size || 0,
    });
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error || new Error('Không thể lưu tệp nhạc lên trình duyệt.'));
    };
  });
}

export async function getUploadedAudioBlob(trackId) {
  const db = await openMusicDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(trackId);
    req.onsuccess = () => {
      db.close();
      resolve(req.result?.blob || null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error || new Error('Không thể đọc tệp nhạc đã lưu.'));
    };
  });
}

export async function deleteUploadedAudioBlob(trackId) {
  try {
    const db = await openMusicDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(trackId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Bỏ qua nếu IndexedDB không khả dụng
  }
}

export async function clearAllUploadedAudioBlobs() {
  try {
    const db = await openMusicDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    });
  } catch {
    // Bỏ qua nếu IndexedDB không khả dụng
  }
}
