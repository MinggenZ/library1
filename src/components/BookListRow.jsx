import { Pencil, Trash2 } from 'lucide-react';
import { STATUS_LABELS, formatVND } from '../utils/bookHelpers.js';
import BookCover from './BookCover.jsx';
import StarRating from './StarRating.jsx';

/**
 * Dòng hiển thị một quyển sách trong chế độ xem danh sách.
 */
export default function BookListRow({ book, canEdit = true, onViewDetail, onEdit, onDelete }) {
  const genresText = book.genres?.length ? book.genres.join(' · ') : 'Chưa phân loại';

  return (
    <article className="book-list-row">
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
        <h2 className="list-title">{book.title}</h2>
        <div className="list-author">
          {book.author}
          {book.publisher ? ` · ${book.publisher}` : ''} ·{' '}
          <span className={`status-${book.status}`}>{STATUS_LABELS[book.status]}</span>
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
