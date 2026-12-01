import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../lib/firebase.js';
import { OperationType, handleFirestoreError } from '../lib/firestoreError.js';
import { MAX_COVER_URL_LENGTH, isSafeCoverUrl } from '../utils/bookHelpers.js';

const BOOKS_COLLECTION = 'books';

/**
 * Chuẩn hóa dữ liệu trước khi ghi vào Firestore để khớp tuyệt đối với firebase-blueprint.json và firestore.rules.
 */
function sanitizeBookPayload(payload) {
  const title = String(payload.title || '').trim().slice(0, 200);
  const author = String(payload.author || '').trim().slice(0, 150);
  const publisher = String(payload.publisher || '').trim().replace(/\s+/g, ' ').slice(0, 150);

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

  return {
    title,
    author,
    publisher,
    genres,
    coverUrl,
    status,
    rating,
    notes,
    price,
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
 * Lắng nghe danh sách sách thời gian thực của người dùng đang đăng nhập.
 */
export function subscribeBooks(userId, onData, onError) {
  const booksRef = collection(db, BOOKS_COLLECTION);
  const q = query(booksRef, where('ownerId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const books = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          ownerId: data.ownerId,
          title: data.title || '',
          author: data.author || '',
          publisher: data.publisher || '',
          genres: Array.isArray(data.genres) ? data.genres : [],
          coverUrl: data.coverUrl || '',
          status: data.status || 'chua_doc',
          rating: data.rating ?? null,
          notes: data.notes || '',
          price: typeof data.price === 'number' ? data.price : 0,
          createdAt: formatTimestamp(data.createdAt),
          rawCreatedAt: data.createdAt || null,
        };
      });
      onData(books);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, BOOKS_COLLECTION);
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
      genres: ['Văn học Việt Nam', 'Thiếu nhi', 'Phiêu lưu'],
      coverUrl: '/src/assets/images/cover_de_men_1796046761430.jpg',
      status: 'da_doc',
      rating: 5,
      price: 68000,
      notes:
        'Tác phẩm kinh điển gắn liền với tuổi thơ, ngôn ngữ miêu tả thiên nhiên sinh động và bài học trưởng thành sâu sắc.',
    },
    {
      title: 'Nhà Giả Kim',
      author: 'Paulo Coelho',
      publisher: 'Nhã Nam',
      genres: ['Tiểu thuyết', 'Triết lý'],
      coverUrl: '/src/assets/images/cover_nha_gia_kim_1796046761551.jpg',
      status: 'da_doc',
      rating: 5,
      price: 79000,
      notes:
        'Câu chuyện nhẹ nhàng về hành trình theo đuổi vận mệnh và lắng nghe trái tim mình qua những thử thách trên sa mạc.',
    },
    {
      title: 'Tuổi Trẻ Đáng Giá Bao Nhiêu',
      author: 'Rosie Nguyễn',
      publisher: 'Nhã Nam',
      genres: ['Kỹ năng sống', 'Tản văn'],
      coverUrl: '/src/assets/images/cover_tuoi_tre_1796046761891.jpg',
      status: 'dang_doc',
      rating: 4,
      price: 90000,
      notes:
        'Đang đọc đến phần tự học và đọc sách mỗi ngày. Rất nhiều gợi ý thực tế để xây dựng thói quen tốt.',
    },
    {
      title: 'Rừng Na Uy',
      author: 'Haruki Murakami',
      publisher: 'Nhã Nam',
      genres: ['Tiểu thuyết', 'Văn học Nhật Bản'],
      coverUrl: '/src/assets/images/cover_rung_na_uy_1796046763618.jpg',
      status: 'chua_doc',
      rating: null,
      price: 115000,
      notes:
        'Sách mới mua đầu tháng, dự định đọc vào cuối tuần trong những ngày trời mát.',
    },
  ];

  try {
    const batch = writeBatch(db);
    const booksRef = collection(db, BOOKS_COLLECTION);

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
    handleFirestoreError(error, OperationType.WRITE, BOOKS_COLLECTION);
  }
}

/**
 * Thêm một quyển sách mới lên Firestore.
 */
export async function createFirestoreBook(userId, payload) {
  const cleanData = sanitizeBookPayload(payload);
  try {
    await addDoc(collection(db, BOOKS_COLLECTION), {
      ...cleanData,
      ownerId: userId,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, BOOKS_COLLECTION);
  }
}

/**
 * Cập nhật thông tin sách trên Firestore (giữ nguyên ownerId và createdAt).
 */
export async function updateFirestoreBook(bookId, payload) {
  const cleanData = sanitizeBookPayload(payload);
  const path = `${BOOKS_COLLECTION}/${bookId}`;
  try {
    await updateDoc(doc(db, BOOKS_COLLECTION, bookId), {
      ...cleanData,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

/**
 * Xóa quyển sách khỏi Firestore.
 */
export async function deleteFirestoreBook(bookId) {
  const path = `${BOOKS_COLLECTION}/${bookId}`;
  try {
    await deleteDoc(doc(db, BOOKS_COLLECTION, bookId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
