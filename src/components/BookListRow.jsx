import { Award, Heart, Pencil, Trash2 } from 'lucide-react';
import {
  STATUS_LABELS,
  formatVND,
  getReadingProgressSummary,
  isLimitedBook,
} from '../utils/bookHelpers.js';
import BookCover from './BookCover.jsx';
import StarRating from './StarRating.jsx';

/**
 * Dòng hiển thị một quyển sách trong chế độ xem danh sách.
 */
export default function BookListRow({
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
  const progress = getReadingProgressSummary(book);

  return (
    <article className={`book-list-row ${isLimited ? 'book-list-row--limited' : ''}`}>
      <div
        className="list-thumb"
        onClick={() => onViewDetail(book)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onViewDetail(book);
          }
        }}
        aria-label={`Xem chi tiết ${book.title}`}
      >
        <BookCover coverUrl={book.coverUrl} title={book.title} author={book.author} />
      </div>

      <button type="button" className="list-info-btn" onClick={() => onViewDetail(book)}>
        <div className="list-title-row">
          <h2 className="list-title">{book.title}</h2>
          {isFavorite && (
            <span className="favorite-inline-heart" aria-label="Sách yêu thích" title="Sách yêu thích">
              <Heart size={13} fill="currentColor" strokeWidth={2} aria-hidden="true" />
            </span>
          )}
          {isLimited && (
            <span className="limited-inline-tag">
              <Award size={12} aria-hidden="true" />
              <span>Limited</span>
            </span>
          )}
        </div>
        <div className="list-author">
          <span>{book.author}</span>
          {book.publisher && (
            <>
              <span aria-hidden="true"> · </span>
              <span
                className="publisher-highlight"
                style={publisherColor ? { '--pub-color': publisherColor } : undefined}
              >
                <span className="publisher-highlight-swatch" aria-hidden="true" />
                <span className="publisher-highlight-name">{book.publisher}</span>
              </span>
            </>
          )}
          {book.printYear ? <span className="tabular-nums">{` · ${book.printYear}`}</span> : null} ·{' '}
          <span className={`status-${book.status}`}>{STATUS_LABELS[book.status]}</span>
          {progress.hasAny && (
            <span className="tabular-nums">
              {progress.pageLabel ? ` · ${progress.pageLabel}` : ''}
              {progress.shortDurationLabel ? ` · ${progress.shortDurationLabel}` : ''}
            </span>
          )}
        </div>
      </button>

      <div className="list-genres" title={genresText}>
        {genresText}
      </div>

      <div className="list-rating">
        <StarRating rating={book.rating} size={14} />
      </div>

      <div className="list-price tabular-nums">{formatVND(book.price)}</div>

      {canEdit ? (
        <div className="card-actions">
          {onToggleFavorite && (
            <button
              type="button"
              className={`icon-btn icon-btn--heart ${isFavorite ? 'icon-btn--heart-active' : ''}`}
              onClick={() => onToggleFavorite(book)}
              aria-pressed={isFavorite}
              aria-label={isFavorite ? `Bỏ thích ${book.title}` : `Thích ${book.title}`}
              title={isFavorite ? 'Bỏ khỏi sách yêu thích' : 'Thêm vào sách yêu thích'}
            >
              <Heart
                size={15}
                fill={isFavorite ? 'currentColor' : 'none'}
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>
          )}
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
      ) : (
        <div className="card-actions" aria-hidden="true" />
      )}
    </article>
  );
}
