import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { OperationType, handleFirestoreError } from '../lib/firestoreError.js';
import { MAX_COVER_URL_LENGTH, isSafeCoverUrl } from '../utils/bookHelpers.js';

const LEGACY_BOOKS_COLLECTION = 'books';
const LIBRARIES_COLLECTION = 'libraries';
const BOOKS_SUBCOLLECTION = 'books';
const SHARES_COLLECTION = 'libraryShares';

const EMAIL_REGEX = /^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,}$/;

/**
 * Tham chiếu đến subcollection sách của một chủ thư viện cụ thể.
 */
function getBooksCollectionRef(ownerId) {
  return collection(db, LIBRARIES_COLLECTION, ownerId, BOOKS_SUBCOLLECTION);
}

/**
 * Chuẩn hóa dữ liệu trước khi ghi vào Firestore để khớp tuyệt đối với firebase-blueprint.json và firestore.rules.
 */
function sanitizeBookPayload(payload) {
  const title = String(payload.title || '').trim().slice(0, 200);
  const author = String(payload.author || '').trim().slice(0, 150);
  const publisher = String(payload.publisher || '').trim().replace(/\s+/g, ' ').slice(0, 150);

  let printYear = null;
  if (payload.printYear !== null && payload.printYear !== undefined && payload.printYear !== '') {
    const parsedYear = Number(payload.printYear);
    if (Number.isInteger(parsedYear) && parsedYear >= 1000 && parsedYear <= 2100) {
      printYear = parsedYear;
    }
  }

  const rawGenres = Array.isArray(payload.genres) ? payload.genres : [];
  const seen = new Set();
  const genres = [];
  for (const g of rawGenres) {
    if (typeof g !== 'string') continue;
    const cleaned = g.trim().replace(/\s+/g, ' ').slice(0, 50);
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (!seen.has(key) && genres.length < 15) {
      seen.add(key);
      genres.push(cleaned);
    }
  }

  const rawCover = String(payload.coverUrl || '').trim();
  const coverUrl =
    rawCover.length <= MAX_COVER_URL_LENGTH && isSafeCoverUrl(rawCover) ? rawCover : '';

  const status = ['chua_doc', 'dang_doc', 'da_doc'].includes(payload.status)
    ? payload.status
    : 'chua_doc';

  let rating = null;
  if (payload.rating !== null && payload.rating !== undefined && payload.rating !== '') {
    const parsedRating = Number(payload.rating);
    if (Number.isInteger(parsedRating) && parsedRating >= 1 && parsedRating <= 5) {
      rating = parsedRating;
    }
  }

  let price = 0;
  if (payload.price !== null && payload.price !== undefined && payload.price !== '') {
    const parsedPrice = Math.trunc(Number(payload.price));
    if (Number.isFinite(parsedPrice) && parsedPrice >= 0) {
      price = Math.min(parsedPrice, 100000000);
    }
  }

  const notes = String(payload.notes || '').trim().slice(0, 2000);

  let currentPage = null;
  if (payload.currentPage !== null && payload.currentPage !== undefined && payload.currentPage !== '') {
    const parsedPage = Number(payload.currentPage);
    if (Number.isInteger(parsedPage) && parsedPage >= 0 && parsedPage <= 100000) {
      currentPage = parsedPage;
    }
  }

  let totalPages = null;
  if (payload.totalPages !== null && payload.totalPages !== undefined && payload.totalPages !== '') {
    const parsedTotal = Number(payload.totalPages);
    if (Number.isInteger(parsedTotal) && parsedTotal >= 1 && parsedTotal <= 100000) {
      totalPages = parsedTotal;
    }
  }

  let readingMinutes = null;
  if (
    payload.readingMinutes !== null &&
    payload.readingMinutes !== undefined &&
    payload.readingMinutes !== ''
  ) {
    const parsedMinutes = Number(payload.readingMinutes);
    if (Number.isInteger(parsedMinutes) && parsedMinutes >= 0 && parsedMinutes <= 1000000) {
      readingMinutes = parsedMinutes;
    }
  }

  const isFavorite = Boolean(payload.isFavorite);

  return {
    title,
    author,
    publisher,
    printYear,
    genres,
    coverUrl,
    status,
    rating,
    notes,
    price,
    currentPage,
    totalPages,
    readingMinutes,
    isFavorite,
  };
}

/**
 * Chuyển Firestore Timestamp sang chuỗi ISO để hiển thị thống nhất trên UI.
 */
function formatTimestamp(ts) {
  if (!ts) return new Date().toISOString();
  if (typeof ts.toDate === 'function') {
    return ts.toDate().toISOString();
  }
  return new Date().toISOString();
}

/**
 * Chuyển dữ liệu sách cũ từ /books sang /libraries/{userId}/books một lần duy nhất để hỗ trợ chia sẻ an toàn.
 */
export async function migrateLegacyBooks(userId) {
  if (!userId) return false;
  const migratedKey = `library_migrated_v2_${userId}`;
  try {
    if (localStorage.getItem(migratedKey) === '1') {
      return false;
    }
  } catch {
    // Bỏ qua lỗi đọc localStorage
  }

  try {
    const legacyQuery = query(
      collection(db, LEGACY_BOOKS_COLLECTION),
      where('ownerId', '==', userId)
    );
    const snapshot = await getDocs(legacyQuery);

    if (snapshot.empty) {
      try {
        localStorage.setItem(migratedKey, '1');
      } catch {
        // Bỏ qua lỗi ghi localStorage
      }
      return false;
    }

    // Batch tối đa 200 sách mỗi lượt (400 thao tác set + delete < giới hạn 500 của Firestore)
    const docs = snapshot.docs;
    for (let i = 0; i < docs.length; i += 200) {
      const chunk = docs.slice(i, i + 200);
      const batch = writeBatch(db);

      for (const legacyDoc of chunk) {
        const data = legacyDoc.data();
        const targetRef = doc(db, LIBRARIES_COLLECTION, userId, BOOKS_SUBCOLLECTION, legacyDoc.id);
        batch.set(targetRef, {
          ...sanitizeBookPayload(data),
          ownerId: userId,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        batch.delete(legacyDoc.ref);
      }

      await batch.commit();
    }

    try {
      localStorage.setItem(migratedKey, '1');
    } catch {
      // Bỏ qua lỗi ghi localStorage
    }
    return true;
  } catch (error) {
    console.warn('Không thể hoàn tất chuyển đổi dữ liệu cũ:', error);
    return false;
  }
}

/**
 * Lắng nghe danh sách sách thời gian thực của thư viện đang xem (của chính mình hoặc người khác chia sẻ).
 */
export function subscribeBooks(libraryOwnerId, onData, onError) {
  const booksRef = getBooksCollectionRef(libraryOwnerId);

  return onSnapshot(
    booksRef,
    (snapshot) => {
      const books = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: data.ownerId || libraryOwnerId,
          title: data.title || '',
          author: data.author || '',
          publisher: data.publisher || '',
          printYear: typeof data.printYear === 'number' ? data.printYear : null,
          genres: Array.isArray(data.genres) ? data.genres : [],
          coverUrl: data.coverUrl || '',
          status: data.status || 'chua_doc',
          rating: data.rating ?? null,
          notes: data.notes || '',
          price: typeof data.price === 'number' ? data.price : 0,
          currentPage: typeof data.currentPage === 'number' ? data.currentPage : null,
          totalPages: typeof data.totalPages === 'number' ? data.totalPages : null,
          readingMinutes: typeof data.readingMinutes === 'number' ? data.readingMinutes : null,
          isFavorite: Boolean(data.isFavorite),
          createdAt: formatTimestamp(data.createdAt),
          rawCreatedAt: data.createdAt || null,
        };
      });
      onData(books);
    },
    (error) => {
      try {
        handleFirestoreError(
          error,
          OperationType.LIST,
          `${LIBRARIES_COLLECTION}/${libraryOwnerId}/${BOOKS_SUBCOLLECTION}`
        );
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

/**
 * Nạp 4 quyển sách mẫu lên Firestore cho người dùng mới.
 */
export async function seedSampleBooks(userId) {
  const sampleBooks = [
    {
      title: 'Dế Mèn Phiêu Lưu Ký',
      author: 'Tô Hoài',
      publisher: 'NXB Kim Đồng',
      printYear: 2020,
      genres: ['Văn học Việt Nam', 'Thiếu nhi', 'Phiêu lưu'],
      coverUrl: '/src/assets/images/cover_de_men_1796046761430.jpg',
      status: 'da_doc',
      rating: 5,
      price: 68000,
      currentPage: 144,
      totalPages: 144,
      readingMinutes: 195,
      isFavorite: true,
      notes:
        'Tác phẩm kinh điển gắn liền với tuổi thơ, ngôn ngữ miêu tả thiên nhiên sinh động và bài học trưởng thành sâu sắc.',
    },
    {
      title: 'Nhà Giả Kim',
      author: 'Paulo Coelho',
      publisher: 'Nhã Nam',
      printYear: 2022,
      genres: ['Tiểu thuyết', 'Triết lý'],
      coverUrl: '/src/assets/images/cover_nha_gia_kim_1796046761551.jpg',
      status: 'da_doc',
      rating: 5,
      price: 79000,
      currentPage: 228,
      totalPages: 228,
      readingMinutes: 260,
      isFavorite: true,
      notes:
        'Câu chuyện nhẹ nhàng về hành trình theo đuổi vận mệnh và lắng nghe trái tim mình qua những thử thách trên sa mạc.',
    },
    {
      title: 'Tuổi Trẻ Đáng Giá Bao Nhiêu',
      author: 'Rosie Nguyễn',
      publisher: 'Nhã Nam',
      printYear: 2021,
      genres: ['Kỹ năng sống', 'Tản văn'],
      coverUrl: '/src/assets/images/cover_tuoi_tre_1796046761891.jpg',
      status: 'dang_doc',
      rating: 4,
      price: 90000,
      currentPage: 132,
      totalPages: 285,
      readingMinutes: 145,
      isFavorite: false,
      notes:
        'Đang đọc đến phần tự học và đọc sách mỗi ngày. Rất nhiều gợi ý thực tế để xây dựng thói quen tốt.',
    },
    {
      title: 'Rừng Na Uy',
      author: 'Haruki Murakami',
      publisher: 'Nhã Nam',
      printYear: 2023,
      genres: ['Tiểu thuyết', 'Văn học Nhật Bản'],
      coverUrl: '/src/assets/images/cover_rung_na_uy_1796046763618.jpg',
      status: 'chua_doc',
      rating: null,
      price: 115000,
      currentPage: 0,
      totalPages: 550,
      readingMinutes: 0,
      isFavorite: false,
      notes:
        'Sách mới mua đầu tháng, dự định đọc vào cuối tuần trong những ngày trời mát.',
    },
  ];

  const path = `${LIBRARIES_COLLECTION}/${userId}/${BOOKS_SUBCOLLECTION}`;
  try {
    const batch = writeBatch(db);
    const booksRef = getBooksCollectionRef(userId);

    for (const item of sampleBooks) {
      const docRef = doc(booksRef);
      batch.set(docRef, {
        ...sanitizeBookPayload(item),
        ownerId: userId,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Thêm một quyển sách mới vào thư viện (chủ sở hữu hoặc người được cấp quyền Chỉnh sửa).
 */
export async function createFirestoreBook(libraryOwnerId, payload) {
  const cleanData = sanitizeBookPayload(payload);
  const path = `${LIBRARIES_COLLECTION}/${libraryOwnerId}/${BOOKS_SUBCOLLECTION}`;
  try {
    await addDoc(getBooksCollectionRef(libraryOwnerId), {
      ...cleanData,
      ownerId: libraryOwnerId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

/**
 * Cập nhật thông tin sách trên Firestore (giữ nguyên ownerId và createdAt).
 */
export async function updateFirestoreBook(libraryOwnerId, bookId, payload) {
  const cleanData = sanitizeBookPayload(payload);
  const path = `${LIBRARIES_COLLECTION}/${libraryOwnerId}/${BOOKS_SUBCOLLECTION}/${bookId}`;
  try {
    await updateDoc(doc(db, LIBRARIES_COLLECTION, libraryOwnerId, BOOKS_SUBCOLLECTION, bookId), {
      ...cleanData,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Xóa quyển sách khỏi thư viện trên Firestore.
 */
export async function deleteFirestoreBook(libraryOwnerId, bookId) {
  const path = `${LIBRARIES_COLLECTION}/${libraryOwnerId}/${BOOKS_SUBCOLLECTION}/${bookId}`;
  try {
    await deleteDoc(doc(db, LIBRARIES_COLLECTION, libraryOwnerId, BOOKS_SUBCOLLECTION, bookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

/* ================= CHIA SẺ THƯ VIỆN KIỂU GOOGLE DRIVE ================= */

export function normalizeShareEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidShareEmail(email) {
  const normalized = normalizeShareEmail(email);
  return normalized.length >= 5 && normalized.length <= 254 && EMAIL_REGEX.test(normalized);
}

export function buildShareDocId(ownerId, memberEmail) {
  return `${ownerId}__${normalizeShareEmail(memberEmail)}`;
}

/**
 * Lắng nghe danh sách những người mình đã chia sẻ thư viện.
 */
export function subscribeMyShares(ownerId, onData, onError) {
  const q = query(collection(db, SHARES_COLLECTION), where('ownerId', '==', ownerId));
  return onSnapshot(
    q,
    (snapshot) => {
      const shares = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: data.ownerId,
            ownerEmail: data.ownerEmail || '',
            ownerName: data.ownerName || '',
            memberEmail: data.memberEmail || '',
            role: data.role === 'editor' ? 'editor' : 'viewer',
            createdAt: formatTimestamp(data.createdAt),
          };
        })
        .sort((a, b) => a.memberEmail.localeCompare(b.memberEmail, 'vi'));
      onData(shares);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SHARES_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

/**
 * Lắng nghe các thư viện của người khác đã chia sẻ cho email Google của mình.
 */
export function subscribeSharedWithMe(userEmail, onData, onError) {
  const normalized = normalizeShareEmail(userEmail);
  if (!normalized) {
    onData([]);
    return () => {};
  }

  const q = query(collection(db, SHARES_COLLECTION), where('memberEmail', '==', normalized));
  return onSnapshot(
    q,
    (snapshot) => {
      const libraries = snapshot.docs
        .map((docSnap) => {
          const data = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: data.ownerId,
            ownerEmail: data.ownerEmail || '',
            ownerName: data.ownerName || '',
            memberEmail: data.memberEmail || '',
            role: data.role === 'editor' ? 'editor' : 'viewer',
            createdAt: formatTimestamp(data.createdAt),
          };
        })
        .sort((a, b) =>
          (a.ownerName || a.ownerEmail).localeCompare(b.ownerName || b.ownerEmail, 'vi')
        );
      onData(libraries);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, SHARES_COLLECTION);
      } catch (wrapped) {
        if (onError) onError(wrapped);
      }
    }
  );
}

/**
 * Thêm hoặc cập nhật quyền chia sẻ cho một email Google tin cậy.
 */
export async function upsertLibraryShare({ ownerId, ownerEmail, ownerName, memberEmail, role }) {
  const cleanMemberEmail = normalizeShareEmail(memberEmail);
  const cleanOwnerEmail = normalizeShareEmail(ownerEmail);
  const cleanOwnerName = String(ownerName || '').trim().slice(0, 120);
  const safeRole = role === 'editor' ? 'editor' : 'viewer';

  if (!isValidShareEmail(cleanMemberEmail)) {
    throw new Error('Địa chỉ email Google không hợp lệ.');
  }
  if (cleanMemberEmail === cleanOwnerEmail) {
    throw new Error('Bạn không thể tự chia sẻ cho chính email của mình.');
  }

  const shareId = buildShareDocId(ownerId, cleanMemberEmail);
  const shareRef = doc(db, SHARES_COLLECTION, shareId);
  const path = `${SHARES_COLLECTION}/${shareId}`;

  let existingSnap;
  try {
    existingSnap = await getDoc(shareRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
    return null;
  }

  if (existingSnap.exists()) {
    try {
      await updateDoc(shareRef, {
        role: safeRole,
        updatedAt: serverTimestamp(),
      });
      return 'updated';
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
      return null;
    }
  }

  try {
    await setDoc(shareRef, {
      ownerId,
      ownerEmail: cleanOwnerEmail,
      ownerName: cleanOwnerName,
      memberEmail: cleanMemberEmail,
      role: safeRole,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return 'created';
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
    return null;
  }
}

/**
 * Đổi vai trò (Chỉ xem / Chỉnh sửa) của một người đã được chia sẻ.
 */
export async function updateLibraryShareRole(shareId, role) {
  const safeRole = role === 'editor' ? 'editor' : 'viewer';
  const path = `${SHARES_COLLECTION}/${shareId}`;
  try {
    await updateDoc(doc(db, SHARES_COLLECTION, shareId), {
      role: safeRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Thu hồi quyền chia sẻ (chủ sở hữu) hoặc rời khỏi thư viện được chia sẻ (người nhận).
 */
export async function removeLibraryShare(shareId) {
  const path = `${SHARES_COLLECTION}/${shareId}`;
  try {
    await deleteDoc(doc(db, SHARES_COLLECTION, shareId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
