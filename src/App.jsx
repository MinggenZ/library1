import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { BookOpen, Plus } from 'lucide-react';
import {
  createFirestoreBook,
  deleteFirestoreBook,
  seedSampleBooks,
  subscribeBooks,
  updateFirestoreBook,
} from './api/firestoreBooks.js';
import AuthGate from './components/AuthGate.jsx';
import BookCard from './components/BookCard.jsx';
import BookDetailModal from './components/BookDetailModal.jsx';
import BookFormModal from './components/BookFormModal.jsx';
import BookListRow from './components/BookListRow.jsx';
import ConfirmDeleteModal from './components/ConfirmDeleteModal.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import FilterToolbar from './components/FilterToolbar.jsx';
import HeaderBar from './components/HeaderBar.jsx';
import OfflineBanner from './components/OfflineBanner.jsx';
import PublisherChart from './components/PublisherChart.jsx';
import RandomBookModal from './components/RandomBookModal.jsx';
import StatsBar from './components/StatsBar.jsx';
import ToastContainer from './components/ToastContainer.jsx';
import { auth, googleProvider } from './lib/firebase.js';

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
  const [genreFilter, setGenreFilter] = useState('');
  const [publisherFilter, setPublisherFilter] = useState('');
  const [sortBy, setSortBy] = useState('newest');
  const [viewMode, setViewMode] = useState('grid');

  // Trạng thái các hộp thoại (modal)
  const [detailBook, setDetailBook] = useState(null);
  const [formModal, setFormModal] = useState({ open: false, book: null });
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRandomOpen, setIsRandomOpen] = useState(false);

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
      metaTheme.setAttribute('content', theme === 'dark' ? '#0b1116' : '#1e4d3b');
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
        setIsLoading(false);
      }
    });
    return () => unsubscribe();
  }, []);

  // Lắng nghe dữ liệu sách thời gian thực từ Firestore khi đã đăng nhập
  useEffect(() => {
    if (!authReady || !user) return undefined;

    setIsLoading(true);
    setLoadError('');

    const unsubscribe = subscribeBooks(
      user.uid,
      async (books) => {
        // Tự động nạp 4 sách mẫu một lần duy nhất cho tài khoản mới chưa có sách
        const seedFlagKey = `library_seeded_${user.uid}`;
        if (books.length === 0 && !localStorage.getItem(seedFlagKey)) {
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
        const message = error?.message?.includes('Quota exceeded')
          ? 'Đã vượt hạn mức đọc/ghi miễn phí trong ngày của Firestore. Hạn mức sẽ tự khôi phục vào ngày mai.'
          : 'Không thể tải dữ liệu từ Firestore. Vui lòng kiểm tra kết nối mạng.';
        setLoadError(message);
        setIsLoading(false);
      }
    );

    return () => unsubscribe();
  }, [authReady, user]);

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
        if (!matchTitle && !matchAuthor && !matchPublisher) return false;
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
        default:
          return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
    });
  }, [allBooks, searchQuery, statusFilter, genreFilter, publisherFilter, sortBy]);

  // Tổng số tiền riêng của nhóm sách đang lọc
  const filteredTotalPrice = useMemo(() => {
    return filteredBooks.reduce((sum, item) => sum + (Number(item.price) || 0), 0);
  }, [filteredBooks]);

  const hasActiveFilters = Boolean(
    searchQuery.trim() || genreFilter || publisherFilter || statusFilter !== 'all'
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
    setGenreFilter('');
    setPublisherFilter('');
    setStatusFilter('all');
  };

  const handleOpenAddModal = () => {
    setFormModal({ open: true, book: null });
  };

  const handleOpenEditModal = (book) => {
    setDetailBook(null);
    setFormModal({ open: true, book });
  };

  const handleRequestDelete = (book) => {
    setDetailBook(null);
    setDeleteTarget(book);
  };

  // Lưu sách mới hoặc cập nhật lên Firestore
  const handleSaveBook = async (payload) => {
    if (!user) return null;
    setIsSaving(true);
    try {
      if (formModal.book) {
        await updateFirestoreBook(formModal.book.id, payload);
        showToast('Đã cập nhật thông tin sách.');
      } else {
        await createFirestoreBook(user.uid, payload);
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
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteFirestoreBook(deleteTarget.id);
      showToast('Đã xóa sách khỏi thư viện.');
      setDeleteTarget(null);
    } catch {
      showToast('Không thể xóa quyển sách này.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleSeedManually = async () => {
    if (!user) return;
    try {
      await seedSampleBooks(user.uid);
      showToast('Đã nạp 4 quyển sách mẫu.');
    } catch {
      showToast('Không thể nạp sách mẫu lúc này.', 'error');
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
        theme={theme}
        onToggleTheme={handleToggleTheme}
        userEmail={user.email}
        onSignOut={handleSignOut}
      />

      <main className="main-content container">
        <StatsBar
          stats={stats}
          activeStatus={statusFilter}
          onSelectStatus={setStatusFilter}
        />

        {!isLoading && !loadError && allBooks.length > 0 && (
          <PublisherChart
            books={allBooks}
            activePublisher={publisherFilter}
            onSelectPublisher={setPublisherFilter}
          />
        )}

        <FilterToolbar
          statusFilter={statusFilter}
          onStatusChange={setStatusFilter}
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
                  theo bộ lọc (tổng{' '}
                  <strong>
                    {new Intl.NumberFormat('vi-VN').format(filteredTotalPrice)} ₫
                  </strong>
                  )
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
              {hasActiveFilters ? 'Không tìm thấy sách phù hợp' : 'Thư viện của bạn đang trống'}
            </h2>
            <p className="empty-state-desc">
              {hasActiveFilters
                ? 'Hãy thử đổi từ khóa tìm kiếm, thể loại, nhà phát hành hoặc trạng thái đọc khác.'
                : 'Hãy thêm quyển sách đầu tiên hoặc nạp nhanh bộ sách mẫu để bắt đầu.'}
            </p>
            {hasActiveFilters ? (
              <button type="button" className="btn btn-secondary" onClick={handleResetFilters}>
                Hiển thị tất cả sách
              </button>
            ) : (
              <div style={{ display: 'inline-flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button type="button" className="btn btn-primary" onClick={handleOpenAddModal}>
                  <Plus size={18} aria-hidden="true" />
                  <span>Thêm sách đầu tiên</span>
                </button>
                <button type="button" className="btn btn-secondary" onClick={handleSeedManually}>
                  Nạp 4 sách mẫu
                </button>
              </div>
            )}
          </div>
        )}

        {!isLoading && !loadError && filteredBooks.length > 0 && viewMode === 'grid' && (
          <section className="books-grid" aria-label="Danh sách sách dạng lưới">
            {filteredBooks.map((book) => (
              <BookCard
                key={book.id}
                book={book}
                onViewDetail={setDetailBook}
                onEdit={handleOpenEditModal}
                onDelete={handleRequestDelete}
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
                onViewDetail={setDetailBook}
                onEdit={handleOpenEditModal}
                onDelete={handleRequestDelete}
              />
            ))}
          </section>
        )}
      </main>

      <BookDetailModal
        book={detailBook}
        onClose={() => setDetailBook(null)}
        onEdit={handleOpenEditModal}
        onDelete={handleRequestDelete}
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
        onClose={() => setIsRandomOpen(false)}
        onEdit={handleOpenEditModal}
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
