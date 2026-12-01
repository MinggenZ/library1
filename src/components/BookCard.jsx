import { Award, Bookmark, BookOpenCheck, Clock, Pencil, Trash2 } from 'lucide-react';
import { STATUS_LABELS, formatVND, isLimitedBook } from '../utils/bookHelpers.js';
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
export default function BookCard({ book, canEdit = true, onViewDetail, onEdit, onDelete }) {
  const isLimited = isLimitedBook(book);
  const genresText = book.genres?.length ? book.genres.join(' · ') : 'Chưa phân loại';
  const metaLine = book.publisher ? `${book.publisher} · ${genresText}` : genresText;

  return (
    <article className={`book-card ${isLimited ? 'book-card--limited' : ''}`}>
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
            {metaLine}
          </div>

          <StarRating rating={book.rating} size={14} />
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
