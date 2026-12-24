import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bookmark,
  BookOpen,
  BookOpenCheck,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Pencil,
  Trash2,
} from 'lucide-react';
import {
  STATUS_LABELS,
  formatVND,
  getPublisherColor,
  getReadingProgressSummary,
  isLimitedBook,
} from '../utils/bookHelpers.js';
import BookCover from './BookCover.jsx';
import StarRating from './StarRating.jsx';

const SPINE_FALLBACK_COLORS = [
  '#1f4ea8',
  '#8c2f44',
  '#0f6b6c',
  '#a65f0a',
  '#4f3b8c',
  '#354b63',
];

function hashString(str = '') {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function getBookHeightPercent(title = '') {
  const heights = [100, 95, 97, 92, 99, 94];
  return heights[hashString(title) % heights.length];
}

function getSpineHeightPx(title = '') {
  const heights = [242, 224, 236, 214, 248, 228];
  return heights[hashString(title) % heights.length];
}

function getSpineWidthPx(book) {
  const pages = Number(book?.totalPages) || 0;
  if (pages >= 500) return 60;
  if (pages >= 360) return 54;
  if (pages >= 220) return 48;
  if (pages > 0) return 42;
  const fallback = [44, 48, 52, 46];
  return fallback[hashString(book?.title || '') % fallback.length];
}

function StatusIcon({ status }) {
  if (status === 'da_doc') return <BookOpenCheck size={14} aria-hidden="true" />;
  if (status === 'dang_doc') return <Clock size={14} aria-hidden="true" />;
  return <Bookmark size={14} aria-hidden="true" />;
}

/**
 * Kệ sách gỗ nằm ngang cuộn trái/phải liên tục để lướt chọn sách.
 * - mode = 'shelf': Sách dựng mặt bìa 3D trên một tấm ván gỗ dài.
 * - mode = 'spine': Sách xếp sát theo gáy (màu nhà phát hành, độ dày theo số trang).
 */
export default function BookshelfView({
  books,
  mode = 'shelf',
  canEdit = true,
  publisherColorMap,
  onViewDetail,
  onEdit,
  onDelete,
  onToggleFavorite,
}) {
  const scrollerRef = useRef(null);
  const [selectedBookId, setSelectedBookId] = useState('');
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  // Cuốn sách đang đặt trên bục xem nhanh
  const selectedBook = useMemo(() => {
    if (!books.length) return null;
    const found = books.find((item) => item.id === selectedBookId);
    if (found) return found;
    return books.find((item) => item.status === 'dang_doc') || books[0];
  }, [books, selectedBookId]);

  const selectedIndex = useMemo(() => {
    if (!selectedBook) return -1;
    return books.findIndex((item) => item.id === selectedBook.id);
  }, [books, selectedBook]);

  useEffect(() => {
    if (selectedBook && selectedBook.id !== selectedBookId) {
      setSelectedBookId(selectedBook.id);
    }
  }, [selectedBook, selectedBookId]);

  // Cập nhật trạng thái bật/tắt nút mũi tên cuộn ngang
  const syncScrollButtons = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    setCanScrollLeft(el.scrollLeft > 4);
    setCanScrollRight(maxScroll > 4 && el.scrollLeft < maxScroll - 4);
  }, []);

  useEffect(() => {
    syncScrollButtons();
    const el = scrollerRef.current;
    if (!el) return undefined;

    const handleResize = () => syncScrollButtons();
    window.addEventListener('resize', handleResize);
    el.addEventListener('scroll', syncScrollButtons, { passive: true });

    let ro;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncScrollButtons);
      ro.observe(el);
    }

    return () => {
      window.removeEventListener('resize', handleResize);
      el.removeEventListener('scroll', syncScrollButtons);
      if (ro) ro.disconnect();
    };
  }, [books.length, mode, syncScrollButtons]);

  // Hỗ trợ lăn con lăn chuột dọc trên kệ để trượt ngang mượt mà (không chặn khi đã chạm đầu/cuối)
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return undefined;

    const handleWheel = (event) => {
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const maxScroll = el.scrollWidth - el.clientWidth;
      if (maxScroll <= 2) return;

      const scrollingRight = event.deltaY > 0;
      const atStart = el.scrollLeft <= 1;
      const atEnd = el.scrollLeft >= maxScroll - 1;
      if ((scrollingRight && atEnd) || (!scrollingRight && atStart)) {
        return;
      }

      event.preventDefault();
      el.scrollLeft += event.deltaY;
    };

    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [books.length, mode]);

  const scrollShelfBy = (direction) => {
    const el = scrollerRef.current;
    if (!el) return;
    const step = Math.max(280, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const handleBookPick = (book, element) => {
    if (selectedBook?.id === book.id) {
      onViewDetail(book);
      return;
    }
    setSelectedBookId(book.id);
    if (element && typeof element.scrollIntoView === 'function') {
      element.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  };

  const selectedIsLimited = selectedBook ? isLimitedBook(selectedBook) : false;
  const selectedIsFavorite = Boolean(selectedBook?.isFavorite);
  const selectedPublisherColor = selectedBook
    ? getPublisherColor(selectedBook.publisher, publisherColorMap)
    : '';
  const selectedProgress = selectedBook ? getReadingProgressSummary(selectedBook) : null;

  return (
    <section
      className="bookshelf-workspace"
      aria-label={mode === 'spine' ? 'Kệ sách ngang theo gáy' : 'Kệ sách gỗ cuộn ngang'}
    >
      {/* Bục đọc / xem nhanh cuốn sách đang chọn trên kệ */}
      {selectedBook && (
        <div
          className={`shelf-stand ${selectedIsLimited ? 'shelf-stand--limited' : ''}`}
          aria-live="polite"
        >
          <div className="shelf-stand-cover-wrap">
            <button
              type="button"
              className="shelf-stand-cover-btn"
              onClick={() => onViewDetail(selectedBook)}
              aria-label={`Mở chi tiết sách ${selectedBook.title}`}
            >
              <BookCover
                coverUrl={selectedBook.coverUrl}
                title={selectedBook.title}
                author={selectedBook.author}
              />
              {selectedIsLimited && (
                <span className="limited-ribbon limited-ribbon--sm" aria-label="Phiên bản Limited">
                  <Award size={10} aria-hidden="true" />
                  <span>Limited</span>
                </span>
              )}
            </button>
          </div>

          <div className="shelf-stand-info">
            <div className="shelf-stand-meta-top">
              <span className={`book-card-status status-${selectedBook.status}`}>
                <StatusIcon status={selectedBook.status} />
                <span>{STATUS_LABELS[selectedBook.status] || 'Chưa đọc'}</span>
              </span>
              {selectedIsLimited && (
                <span className="limited-inline-tag">
                  <Award size={12} aria-hidden="true" />
                  <span>Limited</span>
                </span>
              )}
              {selectedBook.printYear && (
                <span className="shelf-stand-year tabular-nums">{selectedBook.printYear}</span>
              )}
            </div>

            <h2 className="shelf-stand-title">{selectedBook.title}</h2>
            <p className="shelf-stand-author">
              <span>{selectedBook.author}</span>
              {selectedBook.publisher && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span
                    className="publisher-highlight"
                    style={
                      selectedPublisherColor ? { '--pub-color': selectedPublisherColor } : undefined
                    }
                  >
                    <span className="publisher-highlight-swatch" aria-hidden="true" />
                    <span className="publisher-highlight-name">{selectedBook.publisher}</span>
                  </span>
                </>
              )}
            </p>

            <div className="shelf-stand-subrow">
              <StarRating rating={selectedBook.rating} size={14} />
              <span aria-hidden="true" className="shelf-stand-dot">
                ·
              </span>
              <span className="shelf-stand-price tabular-nums">{formatVND(selectedBook.price)}</span>
              {selectedBook.genres?.length > 0 && (
                <>
                  <span aria-hidden="true" className="shelf-stand-dot">
                    ·
                  </span>
                  <span className="shelf-stand-genres">{selectedBook.genres.join(' · ')}</span>
                </>
              )}
            </div>

            {selectedProgress?.hasAny && (
              <div className="shelf-stand-progress">
                <div className="book-card-progress-text tabular-nums">
                  {selectedProgress.pageLabel ? selectedProgress.pageLabel : ''}
                  {selectedProgress.percent !== null ? ` (${selectedProgress.percent}%)` : ''}
                  {selectedProgress.pageLabel && selectedProgress.shortDurationLabel ? ' · ' : ''}
                  {selectedProgress.shortDurationLabel ? selectedProgress.shortDurationLabel : ''}
                </div>
                {selectedProgress.percent !== null && (
                  <div className="reading-progress-track" aria-hidden="true">
                    <div
                      className="reading-progress-fill"
                      style={{ width: `${selectedProgress.percent}%` }}
                    />
                  </div>
                )}
              </div>
            )}

            <div className="shelf-stand-actions">
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onViewDetail(selectedBook)}
              >
                <BookOpen size={15} aria-hidden="true" />
                <span>Xem chi tiết</span>
              </button>

              {canEdit && onToggleFavorite && (
                <button
                  type="button"
                  className={`btn btn-secondary btn-sm ${
                    selectedIsFavorite ? 'shelf-fav-btn--active' : ''
                  }`}
                  onClick={() => onToggleFavorite(selectedBook)}
                  aria-pressed={selectedIsFavorite}
                >
                  <Heart
                    size={15}
                    fill={selectedIsFavorite ? 'currentColor' : 'none'}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                  <span>{selectedIsFavorite ? 'Đã thích' : 'Yêu thích'}</span>
                </button>
              )}

              {canEdit && (
                <>
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => onEdit(selectedBook)}
                    aria-label={`Chỉnh sửa ${selectedBook.title}`}
                    title="Chỉnh sửa sách"
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="icon-btn icon-btn--danger"
                    onClick={() => onDelete(selectedBook)}
                    aria-label={`Xóa ${selectedBook.title}`}
                    title="Xóa sách"
                  >
                    <Trash2 size={15} />
                  </button>
                </>
              )}
            </div>
          </div>

          <p className="shelf-stand-tip">
            Cuộn ngang trên kệ để tìm sách · Nhấn 1 lần để rút sách, nhấn lần nữa để mở chi tiết.
          </p>
        </div>
      )}

      {/* Khung tủ sách ngang 1 dải liên tục */}
      <div className="bookcase-frame bookcase-frame--horizontal">
        <div className="shelf-nav-bar">
          <span className="shelf-nav-count tabular-nums">
            {selectedIndex >= 0
              ? `Đang chọn cuốn ${selectedIndex + 1} / ${books.length}`
              : `${books.length} cuốn trên kệ`}
          </span>
          <div className="shelf-nav-controls">
            <button
              type="button"
              className="shelf-nav-btn"
              onClick={() => scrollShelfBy(-1)}
              disabled={!canScrollLeft}
              aria-label="Cuộn kệ sách sang trái"
              title="Trượt sang trái"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className="shelf-nav-btn"
              onClick={() => scrollShelfBy(1)}
              disabled={!canScrollRight}
              aria-label="Cuộn kệ sách sang phải"
              title="Trượt sang phải"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>

        <div
          className="shelf-scroller"
          ref={scrollerRef}
          tabIndex={0}
          role="region"
          aria-label="Dải kệ sách cuộn ngang"
        >
          <div className="shelf-track">
            <div className={`shelf-books-row shelf-books-row--horizontal shelf-books-row--${mode}`}>
              {books.map((book) => {
                const isSelected = selectedBook?.id === book.id;
                const isLimited = isLimitedBook(book);
                const isFavorite = Boolean(book.isFavorite);
                const pubColor = getPublisherColor(book.publisher, publisherColorMap);

                if (mode === 'spine') {
                  const spineColor =
                    pubColor ||
                    SPINE_FALLBACK_COLORS[hashString(book.title) % SPINE_FALLBACK_COLORS.length];
                  const spineHeight = getSpineHeightPx(book.title);
                  const spineWidth = getSpineWidthPx(book);

                  return (
                    <button
                      key={book.id}
                      type="button"
                      className={`spine-book ${isSelected ? 'spine-book--selected' : ''} ${
                        isLimited ? 'spine-book--limited' : ''
                      }`}
                      style={{
                        '--spine-bg': spineColor,
                        height: `${spineHeight}px`,
                        width: `${spineWidth}px`,
                      }}
                      onClick={(e) => handleBookPick(book, e.currentTarget)}
                      aria-pressed={isSelected}
                      aria-label={`${book.title} — ${book.author}${
                        book.printYear ? ` (${book.printYear})` : ''
                      }`}
                      title={`${book.title} — ${book.author}${
                        book.publisher ? ` · ${book.publisher}` : ''
                      }${book.printYear ? ` · ${book.printYear}` : ''}`}
                    >
                      {isLimited && (
                        <span className="spine-foil-band spine-foil-band--top" aria-hidden="true" />
                      )}

                      {isFavorite && (
                        <span className="spine-heart-mark" aria-hidden="true">
                          <Heart size={10} fill="currentColor" strokeWidth={2} />
                        </span>
                      )}

                      <span className="spine-title">{book.title}</span>

                      {book.printYear && (
                        <span className="spine-year tabular-nums">{book.printYear}</span>
                      )}

                      {isLimited && (
                        <span
                          className="spine-foil-band spine-foil-band--bottom"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                }

                // Chế độ mặc định: sách dựng đứng mặt bìa 3D trên kệ ngang
                const heightPct = getBookHeightPercent(book.title);
                const progress = getReadingProgressSummary(book);

                return (
                  <div
                    key={book.id}
                    className={`shelf-slot shelf-slot--horizontal ${
                      isSelected ? 'shelf-slot--selected' : ''
                    }`}
                  >
                    <div
                      className={`shelf-book-3d ${isSelected ? 'shelf-book-3d--selected' : ''} ${
                        isLimited ? 'shelf-book-3d--limited' : ''
                      }`}
                      style={{ height: `${heightPct}%` }}
                    >
                      {canEdit && onToggleFavorite ? (
                        <button
                          type="button"
                          className={`card-heart-btn shelf-heart-btn ${
                            isFavorite ? 'card-heart-btn--active' : ''
                          }`}
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleFavorite(book);
                          }}
                          aria-pressed={isFavorite}
                          aria-label={
                            isFavorite
                              ? `Bỏ thích ${book.title}`
                              : `Thêm ${book.title} vào sách yêu thích`
                          }
                          title={isFavorite ? 'Bỏ khỏi sách yêu thích' : 'Thêm vào sách yêu thích'}
                        >
                          <Heart
                            size={15}
                            fill={isFavorite ? 'currentColor' : 'none'}
                            strokeWidth={2}
                            aria-hidden="true"
                          />
                        </button>
                      ) : (
                        isFavorite && (
                          <span
                            className="card-heart-badge shelf-heart-btn"
                            aria-label="Sách yêu thích"
                          >
                            <Heart size={14} fill="currentColor" strokeWidth={2} aria-hidden="true" />
                          </span>
                        )
                      )}

                      <button
                        type="button"
                        className="shelf-book-trigger"
                        onClick={(e) => handleBookPick(book, e.currentTarget.closest('.shelf-slot'))}
                        aria-pressed={isSelected}
                        aria-label={`Chọn sách ${book.title} trên kệ`}
                      >
                        <div className="shelf-book-cover">
                          <BookCover
                            coverUrl={book.coverUrl}
                            title={book.title}
                            author={book.author}
                          />
                          {isLimited && (
                            <span
                              className="limited-ribbon limited-ribbon--shelf"
                              aria-label="Phiên bản Limited"
                            >
                              <Award size={11} aria-hidden="true" />
                              <span>Limited</span>
                            </span>
                          )}
                          {progress.percent !== null && (
                            <div
                              className="shelf-cover-progress"
                              aria-hidden="true"
                              title={`Đã đọc ${progress.percent}%`}
                            >
                              <div
                                className="shelf-cover-progress-fill"
                                style={{ width: `${progress.percent}%` }}
                              />
                            </div>
                          )}
                        </div>
                        <span className="shelf-book-page-edge" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Một tấm ván gỗ liền mạch kéo dài xuyên suốt toàn bộ danh sách sách */}
            <div className="shelf-plank" aria-hidden="true">
              <div className="shelf-plank-top" />
              <div className="shelf-plank-front shelf-plank-front--horizontal">
                {mode === 'shelf' && (
                  <div className="shelf-plate-row shelf-plate-row--horizontal">
                    {books.map((book) => {
                      const pubColor = getPublisherColor(book.publisher, publisherColorMap);
                      const isSelected = selectedBook?.id === book.id;
                      return (
                        <div
                          key={book.id}
                          className={`shelf-plate shelf-plate--horizontal ${
                            isSelected ? 'shelf-plate--selected' : ''
                          }`}
                        >
                          {book.publisher ? (
                            <span
                              className="shelf-plate-pub"
                              style={pubColor ? { '--pub-color': pubColor } : undefined}
                              title={book.publisher}
                            >
                              <span className="publisher-highlight-swatch" />
                              <span className="shelf-plate-text">{book.publisher}</span>
                            </span>
                          ) : (
                            <span className="shelf-plate-text" title={book.title}>
                              {book.title}
                            </span>
                          )}
                          {book.printYear && (
                            <span className="shelf-plate-year tabular-nums">{book.printYear}</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
              <div className="shelf-plank-shadow" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
