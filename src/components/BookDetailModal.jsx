import { useEffect, useState } from 'react';
import { Award, BookOpen, Clock, Heart, Pause, Pencil, Play, RotateCcw, Trash2, X } from 'lucide-react';
import {
  STATUS_LABELS,
  formatDateVN,
  formatVND,
  getPublisherColor,
  getReadingProgressSummary,
  isLimitedBook,
} from '../utils/bookHelpers.js';
import { formatAudioTime } from '../utils/musicPlayerUtils.js';
import BookCover from './BookCover.jsx';
import StarRating from './StarRating.jsx';

/**
 * Hộp thoại xem đầy đủ thông tin chi tiết của một quyển sách.
 * Tích hợp hiển thị tiến độ đọc (trang hiện tại, thời gian đã đọc) và bộ bấm giờ/cập nhật nhanh.
 */
export default function BookDetailModal({
  book,
  canEdit = true,
  publisherColorMap,
  onClose,
  onEdit,
  onDelete,
  onUpdateProgress,
  onToggleFavorite,
}) {
  const [pageInput, setPageInput] = useState('');
  const [totalPageInput, setTotalPageInput] = useState('');
  const [extraMinutesInput, setExtraMinutesInput] = useState('');
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [progressError, setProgressError] = useState('');
  const [isSavingProgress, setIsSavingProgress] = useState(false);

  // Đồng bộ form cập nhật nhanh mỗi khi mở quyển sách khác
  useEffect(() => {
    if (!book) return;
    setPageInput(
      book.currentPage !== null && book.currentPage !== undefined ? String(book.currentPage) : ''
    );
    setTotalPageInput(
      book.totalPages !== null && book.totalPages !== undefined ? String(book.totalPages) : ''
    );
    setExtraMinutesInput('');
    setTimerRunning(false);
    setElapsedSeconds(0);
    setProgressError('');
    setIsSavingProgress(false);
  }, [book?.id, book?.currentPage, book?.totalPages]);

  // Bộ đếm giây khi người dùng bấm giờ đọc ngay trên ứng dụng
  useEffect(() => {
    if (!timerRunning || !book) return undefined;
    const intervalId = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [timerRunning, book]);

  useEffect(() => {
    if (!book) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [book, onClose]);

  if (!book) return null;

  const isLimited = isLimitedBook(book);
  const isFavorite = Boolean(book.isFavorite);
  const publisherColor = getPublisherColor(book.publisher, publisherColorMap);
  const genresDisplay = book.genres?.length ? book.genres.join(' · ') : 'Chưa gắn thể loại';
  const progress = getReadingProgressSummary(book);

  const timerMinutesReady = elapsedSeconds >= 30 ? Math.max(1, Math.round(elapsedSeconds / 60)) : 0;

  const handleSaveQuickProgress = async (addedPresetMinutes = 0) => {
    if (!onUpdateProgress || isSavingProgress) return;
    setProgressError('');

    let nextCurrentPage = null;
    if (pageInput.trim() !== '') {
      const parsed = Number(pageInput);
      if (!Number.isInteger(parsed) || parsed < 0 || parsed > 100000) {
        setProgressError('Trang đang đọc phải là số nguyên từ 0 đến 100.000.');
        return;
      }
      nextCurrentPage = parsed;
    }

    let nextTotalPages = null;
    if (totalPageInput.trim() !== '') {
      const parsed = Number(totalPageInput);
      if (!Number.isInteger(parsed) || parsed < 1 || parsed > 100000) {
        setProgressError('Tổng số trang phải là số nguyên từ 1 đến 100.000.');
        return;
      }
      nextTotalPages = parsed;
    }

    if (nextCurrentPage !== null && nextTotalPages !== null && nextCurrentPage > nextTotalPages) {
      setProgressError('Trang đang đọc không được lớn hơn tổng số trang.');
      return;
    }

    let manualAdd = 0;
    if (extraMinutesInput.trim() !== '') {
      const parsedAdd = Number(extraMinutesInput);
      if (!Number.isInteger(parsedAdd) || parsedAdd < 0 || parsedAdd > 10000) {
        setProgressError('Số phút cộng thêm phải là số nguyên không âm.');
        return;
      }
      manualAdd = parsedAdd;
    }

    const totalAdded = addedPresetMinutes + manualAdd + timerMinutesReady;
    const baseMinutes = typeof book.readingMinutes === 'number' ? book.readingMinutes : 0;
    const nextReadingMinutes =
      totalAdded > 0
        ? Math.min(1000000, baseMinutes + totalAdded)
        : book.readingMinutes ?? null;

    setIsSavingProgress(true);
    try {
      await onUpdateProgress(book, {
        currentPage: nextCurrentPage,
        totalPages: nextTotalPages,
        readingMinutes: nextReadingMinutes,
      });
      setExtraMinutesInput('');
      if (timerMinutesReady > 0 || timerRunning) {
        setTimerRunning(false);
        setElapsedSeconds(0);
      }
    } finally {
      setIsSavingProgress(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
    >
      <div className="modal-panel modal-panel--wide">
        <div className="modal-header">
          <h2 id="detail-modal-title" className="modal-title">
            Chi tiết sách
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Đóng hộp thoại chi tiết"
          >
            <X size={19} />
          </button>
        </div>

        <div className="modal-body">
          <div className="detail-layout">
            <div className={`detail-cover ${isLimited ? 'detail-cover--limited' : ''}`}>
              <BookCover coverUrl={book.coverUrl} title={book.title} author={book.author} />
              {isLimited && (
                <span className="limited-ribbon" aria-label="Phiên bản Limited">
                  <Award size={12} aria-hidden="true" />
                  <span>Limited</span>
                </span>
              )}
            </div>

            <div>
              {isLimited && (
                <div className="detail-limited-kicker">
                  <Award size={14} aria-hidden="true" />
                  <span>Phiên bản Limited</span>
                </div>
              )}
              <div className="detail-title-row">
                <h3 className="detail-title">{book.title}</h3>
                {canEdit && onToggleFavorite ? (
                  <button
                    type="button"
                    className={`detail-heart-btn ${isFavorite ? 'detail-heart-btn--active' : ''}`}
                    onClick={() => onToggleFavorite(book)}
                    aria-pressed={isFavorite}
                    aria-label={isFavorite ? `Bỏ thích ${book.title}` : `Thêm ${book.title} vào yêu thích`}
                    title={isFavorite ? 'Bỏ khỏi sách yêu thích' : 'Thêm vào sách yêu thích'}
                  >
                    <Heart
                      size={18}
                      fill={isFavorite ? 'currentColor' : 'none'}
                      strokeWidth={2}
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  isFavorite && (
                    <span
                      className="favorite-inline-heart favorite-inline-heart--lg"
                      aria-label="Sách yêu thích"
                      title="Sách yêu thích"
                    >
                      <Heart size={18} fill="currentColor" strokeWidth={2} aria-hidden="true" />
                    </span>
                  )
                )}
              </div>
              <p className="detail-author">Tác giả: {book.author}</p>

              <div className="detail-meta-grid">
                <div className="detail-meta-item">
                  <span className="detail-meta-label">Trạng thái đọc</span>
                  <span className={`detail-meta-value status-${book.status}`}>
                    {STATUS_LABELS[book.status] || 'Chưa đọc'}
                  </span>
                </div>

                <div className="detail-meta-item">
                  <span className="detail-meta-label">Đánh giá</span>
                  <div className="detail-meta-value">
                    <StarRating rating={book.rating} size={16} />
                  </div>
                </div>

                <div className="detail-meta-item">
                  <span className="detail-meta-label">Giá theo bìa</span>
                  <span className="detail-meta-value tabular-nums">{formatVND(book.price)}</span>
                </div>

                <div className="detail-meta-item">
                  <span className="detail-meta-label">Ngày thêm vào tủ</span>
                  <span className="detail-meta-value tabular-nums">
                    {formatDateVN(book.createdAt) || '—'}
                  </span>
                </div>

                <div className="detail-meta-item">
                  <span className="detail-meta-label">Nhà phát hành</span>
                  <span className="detail-meta-value">
                    {book.publisher ? (
                      <span
                        className="publisher-highlight"
                        style={publisherColor ? { '--pub-color': publisherColor } : undefined}
                      >
                        <span className="publisher-highlight-swatch" aria-hidden="true" />
                        <span className="publisher-highlight-name">{book.publisher}</span>
                      </span>
                    ) : (
                      'Chưa cập nhật'
                    )}
                  </span>
                </div>

                <div className="detail-meta-item">
                  <span className="detail-meta-label">Năm in</span>
                  <span className="detail-meta-value tabular-nums">
                    {book.printYear ? book.printYear : 'Chưa cập nhật'}
                  </span>
                </div>

                <div className="detail-meta-item detail-meta-item--full">
                  <span className="detail-meta-label">Thể loại</span>
                  <span className="detail-meta-value">{genresDisplay}</span>
                </div>
              </div>

              {/* Khối Tiến độ đọc & Bấm giờ */}
              <div className="detail-progress-card">
                <div className="detail-progress-header">
                  <span className="detail-progress-title">
                    <BookOpen size={15} aria-hidden="true" />
                    <span>Tiến độ đọc</span>
                  </span>
                  {progress.percent !== null && (
                    <span className="detail-progress-percent tabular-nums">
                      {progress.percent}% hoàn thành
                    </span>
                  )}
                </div>

                <div className="detail-progress-stats tabular-nums">
                  <span>
                    Trang:{' '}
                    <strong>{progress.pageLabel || 'Chưa cập nhật'}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Thời gian đọc:{' '}
                    <strong>{progress.durationLabel || 'Chưa ghi nhận'}</strong>
                  </span>
                </div>

                {progress.percent !== null && (
                  <div className="reading-progress-track reading-progress-track--lg" aria-hidden="true">
                    <div
                      className="reading-progress-fill"
                      style={{ width: `${progress.percent}%` }}
                    />
                  </div>
                )}

                {canEdit && onUpdateProgress && (
                  <div className="detail-progress-editor">
                    <div className="detail-timer-row">
                      <span className="detail-timer-clock tabular-nums">
                        <Clock size={14} aria-hidden="true" />
                        <span>{formatAudioTime(elapsedSeconds)}</span>
                      </span>

                      <div className="detail-timer-actions">
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => setTimerRunning((prev) => !prev)}
                          disabled={isSavingProgress}
                        >
                          {timerRunning ? (
                            <>
                              <Pause size={14} aria-hidden="true" />
                              <span>Tạm dừng</span>
                            </>
                          ) : (
                            <>
                              <Play size={14} aria-hidden="true" />
                              <span>{elapsedSeconds > 0 ? 'Tiếp tục' : 'Bấm giờ đọc'}</span>
                            </>
                          )}
                        </button>

                        {elapsedSeconds > 0 && (
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={() => {
                              setTimerRunning(false);
                              setElapsedSeconds(0);
                            }}
                            title="Đặt lại bộ đếm giờ"
                            aria-label="Đặt lại bộ đếm giờ"
                          >
                            <RotateCcw size={14} />
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="detail-quick-inputs">
                      <label className="detail-quick-field">
                        <span>Trang hiện tại</span>
                        <input
                          type="number"
                          min="0"
                          max="100000"
                          className="form-input form-input--compact tabular-nums"
                          placeholder="0"
                          value={pageInput}
                          onChange={(e) => {
                            setPageInput(e.target.value);
                            if (progressError) setProgressError('');
                          }}
                        />
                      </label>

                      <label className="detail-quick-field">
                        <span>Tổng trang</span>
                        <input
                          type="number"
                          min="1"
                          max="100000"
                          className="form-input form-input--compact tabular-nums"
                          placeholder="320"
                          value={totalPageInput}
                          onChange={(e) => {
                            setTotalPageInput(e.target.value);
                            if (progressError) setProgressError('');
                          }}
                        />
                      </label>

                      <label className="detail-quick-field">
                        <span>Cộng thêm (phút)</span>
                        <input
                          type="number"
                          min="0"
                          max="10000"
                          className="form-input form-input--compact tabular-nums"
                          placeholder={timerMinutesReady > 0 ? `+${timerMinutesReady}` : '0'}
                          value={extraMinutesInput}
                          onChange={(e) => {
                            setExtraMinutesInput(e.target.value);
                            if (progressError) setProgressError('');
                          }}
                        />
                      </label>

                      <div className="detail-quick-save">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleSaveQuickProgress(0)}
                          disabled={isSavingProgress}
                        >
                          {isSavingProgress
                            ? 'Đang lưu...'
                            : timerMinutesReady > 0
                              ? `Lưu (+${timerMinutesReady}p)`
                              : 'Lưu tiến độ'}
                        </button>
                      </div>
                    </div>

                    {progressError && <div className="form-error">{progressError}</div>}
                  </div>
                )}
              </div>

              <div>
                <div className="detail-notes-label">Ghi chú cá nhân</div>
                <p className="detail-notes-text">
                  {book.notes ? book.notes : 'Chưa có ghi chú nào cho quyển sách này.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          {canEdit ? (
            <>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => onDelete(book)}
              >
                <Trash2 size={15} aria-hidden="true" />
                <span>Xóa sách</span>
              </button>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => onEdit(book)}
              >
                <Pencil size={15} aria-hidden="true" />
                <span>Chỉnh sửa</span>
              </button>
            </>
          ) : (
            <button type="button" className="btn btn-primary btn-sm" onClick={onClose}>
              Đóng
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
