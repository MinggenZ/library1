import { Award, Bookmark, BookOpenCheck, Clock, Heart, Pencil, Trash2 } from 'lucide-react';
import {
  STATUS_LABELS,
  formatVND,
  getReadingProgressSummary,
  isLimitedBook,
} from '../utils/bookHelpers.js';
import BookCover from './BookCover.jsx';
import StarRating from './StarRating.jsx';

function StatusIcon({ status }) {
  if (status === 'da_doc') return <BookOpenCheck size={14} aria-hidden="true" />;
  if (status === 'dang_doc') return <Clock size={14} aria-hidden="true" />;
  return <Bookmark size={14} aria-hidden="true" />;
}

/**
 * Thẻ hiển thị một quyển sách trong chế độ xem lưới.
 */
export default function BookCard({
  book,
  canEdit = true,
  publisherColor = '',
  onViewDetail,
  onEdit,
  onDelete,
  onToggleFavorite,
}) {
  const isLimited = isLimitedBook(book);
  const isFavorite = Boolean(book.isFavorite);
  const genresText = book.genres?.length ? book.genres.join(' · ') : 'Chưa phân loại';
  const metaParts = [];
  if (book.publisher) metaParts.push(book.publisher);
  if (book.printYear) metaParts.push(String(book.printYear));
  metaParts.push(genresText);
  const metaLine = metaParts.join(' · ');

  const progress = getReadingProgressSummary(book);
  const progressParts = [];
  if (progress.pageLabel) {
    progressParts.push(
      progress.percent !== null ? `${progress.pageLabel} (${progress.percent}%)` : progress.pageLabel
    );
  }
  if (progress.shortDurationLabel) {
    progressParts.push(progress.shortDurationLabel);
  }
  const progressLine = progressParts.join(' · ');

  return (
    <article className={`book-card ${isLimited ? 'book-card--limited' : ''}`}>
      {canEdit && onToggleFavorite ? (
        <button
          type="button"
          className={`card-heart-btn ${isFavorite ? 'card-heart-btn--active' : ''}`}
          onClick={() => onToggleFavorite(book)}
          aria-pressed={isFavorite}
          aria-label={
            isFavorite
              ? `Bỏ thích ${book.title}`
              : `Thêm ${book.title} vào sách yêu thích`
          }
          title={isFavorite ? 'Bỏ khỏi sách yêu thích' : 'Thêm vào sách yêu thích'}
        >
          <Heart
            size={16}
            fill={isFavorite ? 'currentColor' : 'none'}
            strokeWidth={2}
            aria-hidden="true"
          />
        </button>
      ) : (
        isFavorite && (
          <span className="card-heart-badge" aria-label="Sách yêu thích" title="Sách yêu thích">
            <Heart size={15} fill="currentColor" strokeWidth={2} aria-hidden="true" />
          </span>
        )
      )}

      <button
        type="button"
        className="book-card-clickable"
        onClick={() => onViewDetail(book)}
        aria-label={`Xem chi tiết sách ${book.title}`}
      >
        <div className="book-cover-frame">
          <BookCover coverUrl={book.coverUrl} title={book.title} author={book.author} />
          {isLimited && (
            <span className="limited-ribbon" aria-label="Phiên bản Limited">
              <Award size={12} aria-hidden="true" />
              <span>Limited</span>
            </span>
          )}
        </div>

        <div className="book-card-body">
          <span className={`book-card-status status-${book.status}`}>
            <StatusIcon status={book.status} />
            <span>{STATUS_LABELS[book.status] || 'Chưa đọc'}</span>
          </span>

          <h2 className="book-card-title" title={book.title}>
            {book.title}
          </h2>
          <p className="book-card-author" title={book.author}>
            {book.author}
          </p>

          <div className="book-meta-line" title={metaLine}>
            {book.publisher && (
              <>
                <span
                  className="publisher-highlight"
                  style={publisherColor ? { '--pub-color': publisherColor } : undefined}
                >
                  <span className="publisher-highlight-swatch" aria-hidden="true" />
                  <span className="publisher-highlight-name">{book.publisher}</span>
                </span>
                <span aria-hidden="true"> · </span>
              </>
            )}
            {book.printYear && (
              <>
                <span className="tabular-nums">{book.printYear}</span>
                <span aria-hidden="true"> · </span>
              </>
            )}
            <span>{genresText}</span>
          </div>

          <StarRating rating={book.rating} size={14} />

          {progress.hasAny && (
            <div className="book-card-progress">
              <div className="book-card-progress-text tabular-nums" title={progressLine}>
                {progressLine}
              </div>
              {progress.percent !== null && (
                <div className="reading-progress-track" aria-hidden="true">
                  <div
                    className="reading-progress-fill"
                    style={{ width: `${progress.percent}%` }}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </button>

      <div className="book-card-footer">
        <span className="book-price tabular-nums">{formatVND(book.price)}</span>
        {canEdit && (
          <div className="card-actions">
            <button
              type="button"
              className="icon-btn"
              onClick={() => onEdit(book)}
              aria-label={`Chỉnh sửa ${book.title}`}
              title="Chỉnh sửa"
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              className="icon-btn icon-btn--danger"
              onClick={() => onDelete(book)}
              aria-label={`Xóa ${book.title}`}
              title="Xóa sách"
            >
              <Trash2 size={15} />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
