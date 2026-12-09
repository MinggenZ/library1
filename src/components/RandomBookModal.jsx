import { useCallback, useEffect, useRef, useState } from 'react';
import { Award, Dices, Heart, Pencil, RotateCw, Sparkles, X } from 'lucide-react';
import {
  formatDateVN,
  formatVND,
  getPublisherColor,
  getReadingProgressSummary,
  isLimitedBook,
  STATUS_LABELS,
} from '../utils/bookHelpers.js';
import BookCover from './BookCover.jsx';
import StarRating from './StarRating.jsx';

const CARD_WIDTH = 132;
const CARD_GAP = 14;
const CARD_STEP = CARD_WIDTH + CARD_GAP;
const START_INDEX = 2;
const TARGET_INDEX = 26;
const TOTAL_REEL_ITEMS = 32;
const SPIN_DURATION_MS = 3400;

/**
 * Tạo dãy sách trượt từ phải sang trái và đặt quyển sách trúng thưởng đúng vị trí TARGET_INDEX.
 */
function buildReelSequence(pool, winner) {
  const sequence = [];
  for (let i = 0; i < TOTAL_REEL_ITEMS; i += 1) {
    if (i === TARGET_INDEX) {
      sequence.push({ key: `reel-${i}-${winner.id}`, book: winner, isWinner: true });
      continue;
    }

    let candidate = pool[Math.floor(Math.random() * pool.length)];
    if (pool.length > 1) {
      const prevBook = sequence[i - 1]?.book;
      let guard = 0;
      while (
        guard < 6 &&
        ((prevBook && candidate.id === prevBook.id) ||
          ((i === TARGET_INDEX - 1 || i === TARGET_INDEX + 1) && candidate.id === winner.id))
      ) {
        candidate = pool[Math.floor(Math.random() * pool.length)];
        guard += 1;
      }
    }

    sequence.push({ key: `reel-${i}-${candidate.id}`, book: candidate, isWinner: false });
  }
  return sequence;
}

/**
 * Hộp thoại chọn sách ngẫu nhiên trong toàn bộ thư viện với hiệu ứng dải sách chạy từ phải sang trái.
 * Ngay khi dừng lại ở một quyển sách sẽ hiển thị đầy đủ thông tin chi tiết của quyển đó.
 */
export default function RandomBookModal({
  isOpen,
  allBooks,
  canEdit = true,
  publisherColorMap,
  onClose,
  onEdit,
}) {
  const [reelItems, setReelItems] = useState([]);
  const [winnerBook, setWinnerBook] = useState(null);
  const [phase, setPhase] = useState('idle'); // 'idle' | 'spinning' | 'landed'
  const [trackOffset, setTrackOffset] = useState(0);
  const [transitionActive, setTransitionActive] = useState(false);

  const timersRef = useRef([]);
  const detailCardRef = useRef(null);

  const clearPendingTimers = useCallback(() => {
    for (const timerId of timersRef.current) {
      window.clearTimeout(timerId);
    }
    timersRef.current = [];
  }, []);

  const startSpin = useCallback(
    (pool) => {
      clearPendingTimers();
      if (!pool || pool.length === 0) {
        setReelItems([]);
        setWinnerBook(null);
        setPhase('idle');
        return;
      }

      const chosen = pool[Math.floor(Math.random() * pool.length)];
      const sequence = buildReelSequence(pool, chosen);
      const startOffset = START_INDEX * CARD_STEP + CARD_WIDTH / 2;
      const targetOffset = TARGET_INDEX * CARD_STEP + CARD_WIDTH / 2;

      const prefersReducedMotion =
        typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;

      setReelItems(sequence);
      setWinnerBook(chosen);

      if (prefersReducedMotion) {
        setTransitionActive(false);
        setTrackOffset(targetOffset);
        setPhase('landed');
        return;
      }

      // Đặt vị trí ban đầu không transition, sau đó kích hoạt trượt từ phải sang trái
      setTransitionActive(false);
      setTrackOffset(startOffset);
      setPhase('spinning');

      const startTimer = window.setTimeout(() => {
        setTransitionActive(true);
        setTrackOffset(targetOffset);
      }, 35);

      const finishTimer = window.setTimeout(() => {
        setPhase('landed');
      }, SPIN_DURATION_MS + 60);

      timersRef.current.push(startTimer, finishTimer);
    },
    [clearPendingTimers]
  );

  // Tự động quay ngay khi mở hộp thoại
  useEffect(() => {
    if (!isOpen) {
      clearPendingTimers();
      setPhase('idle');
      setTransitionActive(false);
      return;
    }
    startSpin(allBooks);
    return () => clearPendingTimers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  // Khi dừng lại ở sách mới, tự cuộn nhẹ phần thông tin chi tiết vào tầm nhìn nếu cần (nhất là trên điện thoại)
  useEffect(() => {
    if (phase === 'landed' && detailCardRef.current) {
      detailCardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [phase, winnerBook]);

  // Đóng khi nhấn Escape
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isSpinning = phase === 'spinning';
  const isLanded = phase === 'landed' && Boolean(winnerBook);
  const genresDisplay = winnerBook?.genres?.length
    ? winnerBook.genres.join(' · ')
    : 'Chưa gắn thể loại';

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="random-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel modal-panel--wide">
        <div className="modal-header">
          <div className="random-modal-heading">
            <span className="random-modal-icon" aria-hidden="true">
              <Dices size={18} />
            </span>
            <h2 id="random-modal-title" className="modal-title">
              Chọn sách ngẫu nhiên
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Đóng hộp thoại chọn sách ngẫu nhiên"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {allBooks.length === 0 ? (
            <div className="random-empty">
              <p>Thư viện hiện chưa có quyển sách nào để chọn ngẫu nhiên.</p>
            </div>
          ) : (
            <>
              {/* Khung băng chuyền sách đi từ phải sang trái */}
              <div className="random-reel-stage" aria-live="polite">
                <div className="random-reel-pointer-top" aria-hidden="true" />
                <div className="random-reel-center-frame" aria-hidden="true" />
                <div className="random-reel-pointer-bottom" aria-hidden="true" />

                <div className="random-reel-viewport">
                  <div className="random-reel-anchor">
                    <div
                      className="random-reel-track"
                      style={{
                        transform: `translate3d(-${trackOffset}px, 0, 0)`,
                        transitionDuration: transitionActive ? `${SPIN_DURATION_MS}ms` : '0ms',
                      }}
                    >
                      {reelItems.map((item) => {
                        const isHighlighted = isLanded && item.isWinner;
                        const itemIsLimited = isLimitedBook(item.book);
                        return (
                          <div
                            key={item.key}
                            className={`random-reel-card ${
                              itemIsLimited ? 'random-reel-card--limited' : ''
                            } ${isHighlighted ? 'random-reel-card--winner' : ''}`}
                          >
                            <div className="random-reel-cover">
                              <BookCover
                                coverUrl={item.book.coverUrl}
                                title={item.book.title}
                                author={item.book.author}
                                loading="eager"
                              />
                              {itemIsLimited && (
                                <span className="limited-ribbon limited-ribbon--sm" aria-hidden="true">
                                  <Award size={10} />
                                  <span>Limited</span>
                                </span>
                              )}
                            </div>
                            <div className="random-reel-title" title={item.book.title}>
                              {item.book.title}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              {/* Hiển thị đầy đủ thông tin chi tiết ngay khi dừng */}
              {isLanded && winnerBook && (() => {
                const winnerIsLimited = isLimitedBook(winnerBook);
                return (
                  <div
                    ref={detailCardRef}
                    className={`random-detail-card ${
                      winnerIsLimited ? 'random-detail-card--limited' : ''
                    }`}
                  >
                    <div className="random-result-badge">
                      <Sparkles size={14} aria-hidden="true" />
                      <span>Thông tin chi tiết quyển sách được chọn</span>
                    </div>

                    <div className="detail-layout random-detail-layout">
                      <div
                        className={`detail-cover ${
                          winnerIsLimited ? 'detail-cover--limited' : ''
                        }`}
                      >
                        <BookCover
                          coverUrl={winnerBook.coverUrl}
                          title={winnerBook.title}
                          author={winnerBook.author}
                          loading="eager"
                        />
                        {winnerIsLimited && (
                          <span className="limited-ribbon" aria-label="Phiên bản Limited">
                            <Award size={12} aria-hidden="true" />
                            <span>Limited</span>
                          </span>
                        )}
                      </div>

                      <div>
                        {winnerIsLimited && (
                          <div className="detail-limited-kicker">
                            <Award size={14} aria-hidden="true" />
                            <span>Phiên bản Limited</span>
                          </div>
                        )}
                        <div className="detail-title-row">
                          <h3 className="detail-title">{winnerBook.title}</h3>
                          {winnerBook.isFavorite && (
                            <span
                              className="favorite-inline-heart favorite-inline-heart--lg"
                              aria-label="Sách yêu thích"
                              title="Sách yêu thích"
                            >
                              <Heart size={18} fill="currentColor" strokeWidth={2} aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <p className="detail-author">Tác giả: {winnerBook.author}</p>

                      <div className="detail-meta-grid">
                        <div className="detail-meta-item">
                          <span className="detail-meta-label">Trạng thái đọc</span>
                          <span className={`detail-meta-value status-${winnerBook.status}`}>
                            {STATUS_LABELS[winnerBook.status] || 'Chưa đọc'}
                          </span>
                        </div>

                        <div className="detail-meta-item">
                          <span className="detail-meta-label">Đánh giá</span>
                          <div className="detail-meta-value">
                            <StarRating rating={winnerBook.rating} size={16} />
                          </div>
                        </div>

                        <div className="detail-meta-item">
                          <span className="detail-meta-label">Giá theo bìa</span>
                          <span className="detail-meta-value tabular-nums">
                            {formatVND(winnerBook.price)}
                          </span>
                        </div>

                        <div className="detail-meta-item">
                          <span className="detail-meta-label">Ngày thêm vào tủ</span>
                          <span className="detail-meta-value tabular-nums">
                            {formatDateVN(winnerBook.createdAt) || '—'}
                          </span>
                        </div>

                        <div className="detail-meta-item">
                          <span className="detail-meta-label">Nhà phát hành</span>
                          <span className="detail-meta-value">
                            {winnerBook.publisher ? (
                              <span
                                className="publisher-highlight"
                                style={
                                  getPublisherColor(winnerBook.publisher, publisherColorMap)
                                    ? {
                                        '--pub-color': getPublisherColor(
                                          winnerBook.publisher,
                                          publisherColorMap
                                        ),
                                      }
                                    : undefined
                                }
                              >
                                <span className="publisher-highlight-swatch" aria-hidden="true" />
                                <span className="publisher-highlight-name">
                                  {winnerBook.publisher}
                                </span>
                              </span>
                            ) : (
                              'Chưa cập nhật'
                            )}
                          </span>
                        </div>

                        <div className="detail-meta-item">
                          <span className="detail-meta-label">Năm in</span>
                          <span className="detail-meta-value tabular-nums">
                            {winnerBook.printYear ? winnerBook.printYear : 'Chưa cập nhật'}
                          </span>
                        </div>

                        <div className="detail-meta-item detail-meta-item--full">
                          <span className="detail-meta-label">Thể loại</span>
                          <span className="detail-meta-value">{genresDisplay}</span>
                        </div>

                        {(() => {
                          const winnerProgress = getReadingProgressSummary(winnerBook);
                          if (!winnerProgress.hasAny) return null;
                          return (
                            <div className="detail-meta-item detail-meta-item--full">
                              <span className="detail-meta-label">Tiến độ đọc</span>
                              <span className="detail-meta-value tabular-nums">
                                {winnerProgress.pageLabel || 'Chưa cập nhật trang'}
                                {winnerProgress.percent !== null ? ` (${winnerProgress.percent}%)` : ''}
                                {winnerProgress.durationLabel
                                  ? ` · ${winnerProgress.durationLabel}`
                                  : ''}
                              </span>
                            </div>
                          );
                        })()}
                      </div>

                      <div>
                        <div className="detail-notes-label">Ghi chú cá nhân</div>
                        <p className="detail-notes-text">
                          {winnerBook.notes
                            ? winnerBook.notes
                            : 'Chưa có ghi chú nào cho quyển sách này.'}
                        </p>
                      </div>
                    </div>
                  </div>
                  </div>
                );
              })()}
            </>
          )}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Đóng
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => startSpin(allBooks)}
            disabled={allBooks.length === 0}
          >
            <RotateCw size={16} aria-hidden="true" />
            <span>{isSpinning ? 'Quay lại' : 'Chọn quyển khác'}</span>
          </button>
          {canEdit && isLanded && winnerBook && onEdit && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const picked = winnerBook;
                onClose();
                onEdit(picked);
              }}
            >
              <Pencil size={15} aria-hidden="true" />
              <span>Chỉnh sửa</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
