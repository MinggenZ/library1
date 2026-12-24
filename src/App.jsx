import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { ArrowLeft, BookOpen, LogOut as LeaveIcon, Plus, Users } from 'lucide-react';
import {
  createFirestoreBook,
  deleteFirestoreBook,
  migrateLegacyBooks,
  removeLibraryShare,
  seedSampleBooks,
  subscribeBooks,
  subscribeMyShares,
  subscribeSharedWithMe,
  updateFirestoreBook,
} from './api/firestoreBooks.js';
import AuthGate from './components/AuthGate.jsx';
import BookCard from './components/BookCard.jsx';
import BookDetailModal from './components/BookDetailModal.jsx';
import BookFormModal from './components/BookFormModal.jsx';
import BookListRow from './components/BookListRow.jsx';
import BookshelfView from './components/BookshelfView.jsx';
import ConfirmDeleteModal from './components/ConfirmDeleteModal.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import FilterToolbar from './components/FilterToolbar.jsx';
import HeaderBar from './components/HeaderBar.jsx';
import LibraryHero from './components/LibraryHero.jsx';
import MusicPlayerDock from './components/MusicPlayerDock.jsx';
import OfflineBanner from './components/OfflineBanner.jsx';
import PublisherChart from './components/PublisherChart.jsx';
import RandomBookModal from './components/RandomBookModal.jsx';
import ShareLibraryModal from './components/ShareLibraryModal.jsx';
import StatsBar from './components/StatsBar.jsx';
import ToastContainer from './components/ToastContainer.jsx';
import { auth, googleProvider } from './lib/firebase.js';
import { buildPublisherSlices, getPublisherColor } from './utils/bookHelpers.js';

/**
 * Component gốc quản lý xác thực Google, đồng bộ Firestore thời gian thực và giao diện Thư viện sách.
 */
function LibraryApp() {
  // Trạng thái xác thực người dùng Firebase
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');

  // Dữ liệu sách đồng bộ từ Firestore
  const [allBooks, setAllBooks] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  // Bộ lọc, tìm kiếm, sắp xếp và chế độ xem
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [genreFilter, setGenreFilter] = useState('');
  const [publisherFilter, setPublisherFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState(() => {
    try {
      const saved = localStorage.getItem('library_view_mode');
      if (saved === 'shelf' || saved === 'spine' || saved === 'grid' || saved === 'list') {
        return saved;
      }
    } catch {
      // Bỏ qua lỗi đọc localStorage
    }
    return 'shelf';
  });

  useEffect(() => {
    try {
      localStorage.setItem('library_view_mode', viewMode);
    } catch {
      // Bỏ qua lỗi ghi localStorage
    }
  }, [viewMode]);

  // Trạng thái các hộp thoại (modal)
  const [detailBook, setDetailBook] = useState(null);
  const [formModal, setFormModal] = useState({ open: false, book: null });
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRandomOpen, setIsRandomOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);

  // Trạng thái chia sẻ thư viện kiểu Google Drive
  const [myShares, setMyShares] = useState([]);
  const [sharedWithMe, setSharedWithMe] = useState([]);
  const [sharesLoaded, setSharesLoaded] = useState(false);
  const [activeLibraryOwnerId, setActiveLibraryOwnerId] = useState('');

  // Giao diện Sáng / Tối
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem('library_theme');
      if (saved === 'dark' || saved === 'light') return saved;
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
        return 'dark';
      }
    } catch {
      // Bỏ qua lỗi đọc localStorage nếu trình duyệt chặn
    }
    return 'light';
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem('library_theme', theme);
    } catch {
      // Bỏ qua lỗi ghi localStorage
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0f141e' : '#1f56d8');
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Thông báo Toast
  const [toasts, setToasts] = useState([]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (message, type = 'success') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, message, type }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  // Lắng nghe trạng thái đăng nhập Google
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
      if (!firebaseUser) {
        setAllBooks([]);
        setMyShares([]);
        setSharedWithMe([]);
        setSharesLoaded(false);
        setActiveLibraryOwnerId('');
        setIsShareOpen(false);
        setIsLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Lắng nghe danh sách chia sẻ (của mình và những thư viện được chia sẻ cho mình)
  useEffect(() => {
    if (!authReady || !user) return undefined;

    const unsubMyShares = subscribeMyShares(
      user.uid,
      (list) => setMyShares(list),
      () => {}
    );

    const unsubSharedWithMe = subscribeSharedWithMe(
      user.email,
      (list) => {
        setSharedWithMe(list);
        setSharesLoaded(true);
      },
      () => {
        setSharesLoaded(true);
      }
    );

    return () => {
      unsubMyShares();
      unsubSharedWithMe();
    };
  }, [authReady, user]);

  const targetOwnerId = activeLibraryOwnerId || user?.uid || '';
  const isOwnLibrary = Boolean(user && targetOwnerId === user.uid);

  const activeSharedEntry = useMemo(() => {
    if (isOwnLibrary) return null;
    return sharedWithMe.find((item) => item.ownerId === targetOwnerId) || null;
  }, [isOwnLibrary, sharedWithMe, targetOwnerId]);

  const canEdit = isOwnLibrary || activeSharedEntry?.role === 'editor';

  // Nếu thư viện đang xem bị thu hồi quyền chia sẻ thì tự động quay về thư viện của mình
  useEffect(() => {
    if (!user || !sharesLoaded || isOwnLibrary) return;
    if (!activeSharedEntry) {
      setActiveLibraryOwnerId('');
      setDetailBook(null);
      setFormModal({ open: false, book: null });
      setDeleteTarget(null);
      showToast('Quyền truy cập thư viện được chia sẻ đã thay đổi.', 'error');
    }
  }, [user, sharesLoaded, isOwnLibrary, activeSharedEntry, showToast]);

  // Lắng nghe dữ liệu sách thời gian thực từ Firestore cho thư viện đang chọn
  useEffect(() => {
    if (!authReady || !user || !targetOwnerId) return undefined;

    let cancelled = false;
    let unsubscribe = () => {};

    setIsLoading(true);
    setLoadError('');
    setDetailBook(null);

    const startSubscription = async () => {
      // Nếu mở thư viện của chính mình, tự động chuyển dữ liệu cũ từ /books sang /libraries/{uid}/books nếu có
      if (targetOwnerId === user.uid) {
        await migrateLegacyBooks(user.uid);
        if (cancelled) return;
      }

      unsubscribe = subscribeBooks(
        targetOwnerId,
        async (books) => {
          if (cancelled) return;

          // Tự động nạp 4 sách mẫu một lần duy nhất cho tài khoản mới chưa có sách ở thư viện riêng
          const seedFlagKey = `library_seeded_${user.uid}`;
          if (
            targetOwnerId === user.uid &&
            books.length === 0 &&
            !localStorage.getItem(seedFlagKey)
          ) {
            localStorage.setItem(seedFlagKey, '1');
            try {
              await seedSampleBooks(user.uid);
              return;
            } catch (seedErr) {
              console.error('Lỗi khi nạp sách mẫu:', seedErr);
            }
          }

          setAllBooks(books);
          setIsLoading(false);
        },
        (error) => {
          if (cancelled) return;
          const rawMsg = error?.message || '';
          const message = rawMsg.includes('Quota exceeded')
            ? 'Đã vượt hạn mức đọc/ghi miễn phí trong ngày của Firestore. Hạn mức sẽ tự khôi phục vào ngày mai.'
            : rawMsg.toLowerCase().includes('permission')
              ? 'Bạn không có quyền truy cập thư viện này hoặc quyền chia sẻ vừa bị thu hồi.'
              : 'Không thể tải dữ liệu từ Firestore. Vui lòng kiểm tra kết nối mạng.';
          setLoadError(message);
          setIsLoading(false);
        }
      );
    };

    startSubscription();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [authReady, user, targetOwnerId]);

  // Tính 5 chỉ số thống kê: tổng sách, 3 trạng thái đọc và tổng số tiền (VNĐ)
  const stats = useMemo(() => {
    let daDoc = 0;
    let dangDoc = 0;
    let chuaDoc = 0;
    let totalPrice = 0;

    for (const book of allBooks) {
      if (book.status === 'da_doc') daDoc += 1;
      else if (book.status === 'dang_doc') dangDoc += 1;
      else chuaDoc += 1;

      totalPrice += Number(book.price) || 0;
    }

    return {
      total: allBooks.length,
      da_doc: daDoc,
      dang_doc: dangDoc,
      chua_doc: chuaDoc,
      totalPrice,
    };
  }, [allBooks]);

  const favoriteCount = useMemo(
    () => allBooks.filter((book) => Boolean(book.isFavorite)).length,
    [allBooks]
  );

  // Quyển sách đang đọc để mở nhanh ngay từ phần đầu trang
  const currentlyReadingBook = useMemo(
    () => allBooks.find((book) => book.status === 'dang_doc') || null,
    [allBooks]
  );

  // Tổng hợp tất cả thể loại đang có trong tủ sách
  const availableGenres = useMemo(() => {
    const set = new Set();
    for (const book of allBooks) {
      for (const genre of book.genres || []) {
        set.add(genre);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [allBooks]);

  // Tổng hợp tất cả nhà phát hành đang có trong tủ sách
  const availablePublishers = useMemo(() => {
    const map = new Map();
    for (const book of allBooks) {
      const cleaned = (book.publisher || '').trim();
      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (!map.has(key)) {
        map.set(key, cleaned);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'vi'));
  }, [allBooks]);

  // Bảng màu nhà phát hành đồng bộ trực tiếp với biểu đồ tròn
  const publisherColorMap = useMemo(() => buildPublisherSlices(allBooks).colorMap, [allBooks]);

  useEffect(() => {
    if (genreFilter && availableGenres.length > 0 && !availableGenres.includes(genreFilter)) {
      setGenreFilter('');
    }
  }, [genreFilter, availableGenres]);

  useEffect(() => {
    if (
      publisherFilter &&
      publisherFilter !== '__none__' &&
      availablePublishers.length > 0 &&
      !availablePublishers.some((p) => p.toLowerCase() === publisherFilter.toLowerCase())
    ) {
      setPublisherFilter('');
    }
  }, [publisherFilter, availablePublishers]);

  // Lọc và sắp xếp danh sách sách tức thì trên client
  const filteredBooks = useMemo(() => {
    const keyword = searchQuery.trim().toLowerCase();

    const filtered = allBooks.filter((book) => {
      if (statusFilter !== 'all' && book.status !== statusFilter) return false;
      if (favoritesOnly && !book.isFavorite) return false;

      if (genreFilter) {
        const hasGenre = (book.genres || []).some(
          (g) => g.toLowerCase() === genreFilter.toLowerCase()
        );
        if (!hasGenre) return false;
      }

      if (publisherFilter) {
        const bookPub = (book.publisher || '').trim();
        if (publisherFilter === '__none__') {
          if (bookPub !== '') return false;
        } else if (bookPub.toLowerCase() !== publisherFilter.toLowerCase()) {
          return false;
        }
      }

      if (keyword) {
        const matchTitle = book.title.toLowerCase().includes(keyword);
        const matchAuthor = book.author.toLowerCase().includes(keyword);
        const matchPublisher = (book.publisher || '').toLowerCase().includes(keyword);
        const matchYear = book.printYear ? String(book.printYear).includes(keyword) : false;
        if (!matchTitle && !matchAuthor && !matchPublisher && !matchYear) return false;
      }

      return true;
    });

    return filtered.sort((a, b) => {
      switch (sortBy) {
        case 'oldest':
          return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
        case 'title_asc':
          return a.title.localeCompare(b.title, 'vi');
        case 'title_desc':
          return b.title.localeCompare(a.title, 'vi');
        case 'rating_desc':
          return (b.rating ?? 0) - (a.rating ?? 0);
        case 'rating_asc': {
          const rA = a.rating ?? 99;
          const rB = b.rating ?? 99;
          return rA - rB;
        }
        case 'printYear_desc': {
          const yA = a.printYear ?? -1;
          const yB = b.printYear ?? -1;
          return yB - yA;
        }
        case 'printYear_asc': {
          const yA = a.printYear ?? 9999;
          const yB = b.printYear ?? 9999;
          return yA - yB;
        }
        case 'favorites_first': {
          const favDiff = Number(Boolean(b.isFavorite)) - Number(Boolean(a.isFavorite));
          if (favDiff !== 0) return favDiff;
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
        }
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
  }, [allBooks, searchQuery, statusFilter, favoritesOnly, genreFilter, publisherFilter, sortBy]);

  // Tổng số tiền riêng của nhóm sách đang lọc
  const filteredTotalPrice = useMemo(() => {
    return filteredBooks.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  }, [filteredBooks]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      favoritesOnly ||
      genreFilter ||
      publisherFilter ||
      statusFilter !== 'all'
  );

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Lỗi đăng nhập Google:', error);
      setAuthError('Đăng nhập chưa thành công. Vui lòng cho phép cửa sổ bật lên và thử lại.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
      showToast('Đã đăng xuất tài khoản.');
    } catch {
      showToast('Không thể đăng xuất lúc này.', 'error');
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setFavoritesOnly(false);
    setGenreFilter('');
    setPublisherFilter('');
    setStatusFilter('all');
  };

  const handleOpenAddModal = () => {
    if (!canEdit) return;
    setFormModal({ open: true, book: null });
  };

  const handleOpenEditModal = (book) => {
    if (!canEdit) return;
    setDetailBook(null);
    setFormModal({ open: true, book });
  };

  const handleRequestDelete = (book) => {
    if (!canEdit) return;
    setDetailBook(null);
    setDeleteTarget(book);
  };

  // Lưu sách mới hoặc cập nhật lên Firestore
  const handleSaveBook = async (payload) => {
    if (!user || !targetOwnerId || !canEdit) return null;
    setIsSaving(true);
    try {
      if (formModal.book) {
        await updateFirestoreBook(targetOwnerId, formModal.book.id, payload);
        showToast('Đã cập nhật thông tin sách.');
      } else {
        await createFirestoreBook(targetOwnerId, payload);
        showToast('Đã thêm sách mới vào tủ sách đám mây.');
      }
      setFormModal({ open: false, book: null });
      return null;
    } catch (error) {
      const msg = error?.message?.includes('Quota exceeded')
        ? 'Đã chạm hạn mức ghi miễn phí trong ngày của Firestore.'
        : 'Không thể lưu thông tin sách. Vui lòng thử lại.';
      showToast(msg, 'error');
      return null;
    } finally {
      setIsSaving(false);
    }
  };

  // Xóa sách khỏi Firestore
  const handleConfirmDelete = async () => {
    if (!deleteTarget || !targetOwnerId || !canEdit) return;
    setIsDeleting(true);
    try {
      await deleteFirestoreBook(targetOwnerId, deleteTarget.id);
      showToast('Đã xóa sách khỏi thư viện.');
      setDeleteTarget(null);
    } catch {
      showToast('Không thể xóa quyển sách này.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  // Cập nhật nhanh tiến độ đọc (trang hiện tại, tổng số trang, thời gian đọc) ngay trong chi tiết sách
  const handleUpdateBookProgress = async (book, updates) => {
    if (!user || !targetOwnerId || !canEdit || !book) return;
    try {
      await updateFirestoreBook(targetOwnerId, book.id, {
        ...book,
        ...updates,
      });
      showToast('Đã cập nhật tiến độ đọc.');
    } catch (error) {
      const msg = error?.message?.includes('Quota exceeded')
        ? 'Đã chạm hạn mức ghi miễn phí trong ngày của Firestore.'
        : 'Không thể lưu tiến độ đọc lúc này.';
      showToast(msg, 'error');
    }
  };

  // Bật / tắt trạng thái sách yêu thích ngay trên thẻ, bảng hoặc chi tiết sách
  const handleToggleFavorite = async (book) => {
    if (!user || !targetOwnerId || !canEdit || !book) return;
    const nextFavorite = !Boolean(book.isFavorite);
    try {
      await updateFirestoreBook(targetOwnerId, book.id, {
        ...book,
        isFavorite: nextFavorite,
      });
      showToast(
        nextFavorite ? 'Đã thêm vào sách yêu thích.' : 'Đã bỏ khỏi sách yêu thích.'
      );
    } catch (error) {
      const msg = error?.message?.includes('Quota exceeded')
        ? 'Đã chạm hạn mức ghi miễn phí trong ngày của Firestore.'
        : 'Không thể cập nhật sách yêu thích lúc này.';
      showToast(msg, 'error');
    }
  };

  const activeDetailBook = useMemo(() => {
    if (!detailBook) return null;
    return allBooks.find((item) => item.id === detailBook.id) || detailBook;
  }, [detailBook, allBooks]);

  const handleSeedManually = async () => {
    if (!user || !isOwnLibrary) return;
    try {
      await seedSampleBooks(user.uid);
      showToast('Đã nạp 4 quyển sách mẫu.');
    } catch {
      showToast('Không thể nạp sách mẫu lúc này.', 'error');
    }
  };

  const handleSelectLibrary = (ownerId) => {
    const nextId = ownerId === user?.uid ? '' : ownerId;
    if (nextId === activeLibraryOwnerId) return;
    setActiveLibraryOwnerId(nextId);
    setSearchQuery('');
    setFavoritesOnly(false);
    setGenreFilter('');
    setPublisherFilter('');
    setStatusFilter('all');
  };

  const handleLeaveSharedLibrary = async (share) => {
    try {
      await removeLibraryShare(share.id);
      setActiveLibraryOwnerId('');
      showToast(`Đã rời khỏi thư viện của ${share.ownerName || share.ownerEmail}.`);
    } catch {
      showToast('Không thể rời khỏi thư viện lúc này.', 'error');
    }
  };

  if (!authReady) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <p className="auth-desc" style={{ marginBottom: 0 }}>
            Đang khởi tạo thư viện sách...
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <AuthGate
          onSignIn={handleSignIn}
          isSigningIn={isSigningIn}
          authError={authError}
          theme={theme}
          onToggleTheme={handleToggleTheme}
        />
        <OfflineBanner />
      </>
    );
  }

  return (
    <div className="app-shell">
      <HeaderBar
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onAddClick={handleOpenAddModal}
        onRandomClick={() => setIsRandomOpen(true)}
        canPickRandom={!isLoading && !loadError && allBooks.length > 0}
        canEdit={canEdit}
        isOwnLibrary={isOwnLibrary}
        shareCount={myShares.length}
        onShareClick={() => setIsShareOpen(true)}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        userEmail={user.email}
        onSignOut={handleSignOut}
      />

      <main className="main-content container">
        {(sharedWithMe.length > 0 || !isOwnLibrary) && (
          <section className="library-switcher-wrap" aria-label="Chuyển đổi thư viện">
            <div className="library-switcher-tabs" role="tablist" aria-label="Chọn thư viện sách">
              <button
                type="button"
                role="tab"
                aria-selected={isOwnLibrary}
                className={`library-switcher-tab ${
                  isOwnLibrary ? 'library-switcher-tab--active' : ''
                }`}
                onClick={() => handleSelectLibrary(user.uid)}
              >
                <span>Thư viện của tôi</span>
              </button>

              {sharedWithMe.map((share) => {
                const active = targetOwnerId === share.ownerId;
                const ownerLabel = share.ownerName || share.ownerEmail;
                return (
                  <button
                    key={share.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    className={`library-switcher-tab ${
                      active ? 'library-switcher-tab--active' : ''
                    }`}
                    onClick={() => handleSelectLibrary(share.ownerId)}
                    title={`${share.ownerEmail} (${
                      share.role === 'editor' ? 'Chỉnh sửa' : 'Chỉ xem'
                    })`}
                  >
                    <Users size={14} aria-hidden="true" />
                    <span>{ownerLabel}</span>
                    <span className="library-role-tag">
                      {share.role === 'editor' ? 'Chỉnh sửa' : 'Chỉ xem'}
                    </span>
                  </button>
                );
              })}
            </div>

            {!isOwnLibrary && activeSharedEntry && (
              <div className="shared-banner">
                <div className="shared-banner-text">
                  <strong>
                    Đang xem thư viện của{' '}
                    {activeSharedEntry.ownerName || activeSharedEntry.ownerEmail}
                  </strong>
                  <span>
                    {' '}
                    ({activeSharedEntry.ownerEmail}) · Quyền:{' '}
                    {activeSharedEntry.role === 'editor' ? 'Chỉnh sửa' : 'Chỉ xem'}
                  </span>
                </div>
                <div className="shared-banner-actions">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleSelectLibrary(user.uid)}
                  >
                    <ArrowLeft size={14} aria-hidden="true" />
                    <span>Về thư viện của tôi</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleLeaveSharedLibrary(activeSharedEntry)}
                  >
                    <LeaveIcon size={14} aria-hidden="true" />
                    <span>Rời khỏi</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        <LibraryHero
          userName={user.displayName || ''}
          stats={stats}
          favoriteCount={favoriteCount}
          isOwnLibrary={isOwnLibrary}
          sharedOwnerLabel={activeSharedEntry?.ownerName || activeSharedEntry?.ownerEmail || ''}
          readingBook={currentlyReadingBook}
          onOpenBook={setDetailBook}
        />

        <StatsBar
          stats={stats}
          activeStatus={statusFilter}
          onSelectStatus={setStatusFilter}
        />

        <FilterToolbar
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
          favoritesOnly={favoritesOnly}
          onFavoritesOnlyChange={setFavoritesOnly}
          favoriteCount={favoriteCount}
          genreFilter={genreFilter}
          onGenreChange={setGenreFilter}
          availableGenres={availableGenres}
          publisherFilter={publisherFilter}
          onPublisherChange={setPublisherFilter}
          availablePublishers={availablePublishers}
          sortBy={sortBy}
          onSortChange={setSortBy}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
        />

        {!isLoading && !loadError && (
          <div className="results-meta">
            <span className="tabular-nums">
              Hiển thị <strong>{filteredBooks.length}</strong> quyển sách
              {hasActiveFilters ? (
                <>
                  {' '}
                  theo bộ lọc · tổng{' '}
                  <strong>
                    {new Intl.NumberFormat('vi-VN').format(filteredTotalPrice)} ₫
                  </strong>
                </>
              ) : null}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                className="reset-filter-link"
                onClick={handleResetFilters}
              >
                Xóa bộ lọc
              </button>
            )}
          </div>
        )}

        {isLoading && (
          <div className="books-grid" aria-label="Đang tải danh sách sách">
            {[1, 2, 3, 4].map((skeletonId) => (
              <div key={skeletonId} className="skeleton-card">
                <div className="skeleton-box skeleton-cover" />
                <div className="skeleton-body">
                  <div className="skeleton-box skeleton-line skeleton-line--short" />
                  <div className="skeleton-box skeleton-line skeleton-line--medium" />
                  <div className="skeleton-box skeleton-line skeleton-line--short" />
                </div>
              </div>
            ))}
          </div>
        )}

        {!isLoading && loadError && (
          <div className="empty-state">
            <div className="empty-state-icon" aria-hidden="true">
              <BookOpen size={26} />
            </div>
            <h2 className="empty-state-title">Không thể tải tủ sách</h2>
            <p className="empty-state-desc">{loadError}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              Thử tải lại
            </button>
          </div>
        )}

        {!isLoading && !loadError && filteredBooks.length === 0 && (
          <div className="empty-state">
            <div className="empty-state-icon" aria-hidden="true">
              <BookOpen size={26} />
            </div>
            <h2 className="empty-state-title">
              {hasActiveFilters
                ? 'Không tìm thấy sách phù hợp'
                : isOwnLibrary
                  ? 'Thư viện của bạn đang trống'
                  : 'Thư viện được chia sẻ đang trống'}
            </h2>
            <p className="empty-state-desc">
              {hasActiveFilters
                ? 'Hãy thử đổi từ khóa tìm kiếm, thể loại, nhà phát hành hoặc trạng thái đọc khác.'
                : canEdit
                  ? isOwnLibrary
                    ? 'Hãy thêm quyển sách đầu tiên hoặc nạp nhanh bộ sách mẫu để bắt đầu.'
                    : 'Chủ thư viện chưa có sách nào hoặc bạn có thể thêm sách mới.'
                  : 'Chủ thư viện chưa thêm quyển sách nào.'}
            </p>
            {hasActiveFilters ? (
              <button type="button" className="btn btn-secondary" onClick={handleResetFilters}>
                Hiển thị tất cả sách
              </button>
            ) : (
              canEdit && (
                <div style={{ display: 'inline-flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button type="button" className="btn btn-primary" onClick={handleOpenAddModal}>
                    <Plus size={18} aria-hidden="true" />
                    <span>Thêm sách đầu tiên</span>
                  </button>
                  {isOwnLibrary && (
                    <button type="button" className="btn btn-secondary" onClick={handleSeedManually}>
                      Nạp 4 sách mẫu
                    </button>
                  )}
                </div>
              )
            )}
          </div>
        )}

        {!isLoading &&
          !loadError &&
          filteredBooks.length > 0 &&
          (viewMode === 'shelf' || viewMode === 'spine') && (
            <BookshelfView
              books={filteredBooks}
              mode={viewMode}
              canEdit={canEdit}
              publisherColorMap={publisherColorMap}
              onViewDetail={setDetailBook}
              onEdit={handleOpenEditModal}
              onDelete={handleRequestDelete}
              onToggleFavorite={handleToggleFavorite}
            />
          )}

        {!isLoading && !loadError && filteredBooks.length > 0 && viewMode === 'grid' && (
          <section className="books-grid" aria-label="Danh sách sách dạng lưới">
            {filteredBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                canEdit={canEdit}
                publisherColor={getPublisherColor(book.publisher, publisherColorMap)}
                onViewDetail={setDetailBook}
                onEdit={handleOpenEditModal}
                onDelete={handleRequestDelete}
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </section>
        )}

        {!isLoading && !loadError && filteredBooks.length > 0 && viewMode === 'list' && (
          <section className="books-list" aria-label="Danh sách sách dạng bảng">
            {filteredBooks.map((book) => (
              <BookListRow
                key={book.id}
                book={book}
                canEdit={canEdit}
                publisherColor={getPublisherColor(book.publisher, publisherColorMap)}
                onViewDetail={setDetailBook}
                onEdit={handleOpenEditModal}
                onDelete={handleRequestDelete}
                onToggleFavorite={handleToggleFavorite}
              />
            ))}
          </section>
        )}

        <section
          id="library-insights"
          className="insights-audio-section"
          aria-label="Phân tích nhà phát hành và góc nghe nhạc"
        >
          <div className="section-heading-row">
            <h2 className="section-heading-title">Phân tích &amp; nghe nhạc</h2>
          </div>

          <div
            className={`insights-audio-grid ${
              !isLoading && !loadError && allBooks.length > 0 ? '' : 'insights-audio-grid--single'
            }`}
          >
            {!isLoading && !loadError && allBooks.length > 0 && (
              <PublisherChart
                books={allBooks}
                activePublisher={publisherFilter}
                onSelectPublisher={setPublisherFilter}
              />
            )}

            <div id="music-deck" className="music-deck-anchor">
              <MusicPlayerDock user={user} onNotify={showToast} />
            </div>
          </div>
        </section>
      </main>

      <BookDetailModal
        book={activeDetailBook}
        canEdit={canEdit}
        publisherColorMap={publisherColorMap}
        onClose={() => setDetailBook(null)}
        onEdit={handleOpenEditModal}
        onDelete={handleRequestDelete}
        onUpdateProgress={handleUpdateBookProgress}
        onToggleFavorite={handleToggleFavorite}
      />

      <BookFormModal
        isOpen={formModal.open}
        initialBook={formModal.book}
        availablePublishers={availablePublishers}
        isSaving={isSaving}
        onClose={() => setFormModal({ open: false, book: null })}
        onSubmit={handleSaveBook}
      />

      <ConfirmDeleteModal
        book={deleteTarget}
        isDeleting={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <RandomBookModal
        isOpen={isRandomOpen}
        allBooks={allBooks}
        canEdit={canEdit}
        publisherColorMap={publisherColorMap}
        onClose={() => setIsRandomOpen(false)}
        onEdit={handleOpenEditModal}
      />

      <ShareLibraryModal
        isOpen={isShareOpen}
        user={user}
        shares={myShares}
        onClose={() => setIsShareOpen(false)}
        onNotify={showToast}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <OfflineBanner />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <LibraryApp />
    </ErrorBoundary>
  );
}
