import { useEffect } from 'react';
import { Award, Pencil, Trash2, X } from 'lucide-react';
import { STATUS_LABELS, formatDateVN, formatVND, isLimitedBook } from '../utils/bookHelpers.js';
import BookCover from './BookCover.jsx';
import StarRating from './StarRating.jsx';

/**
 * Hộp thoại xem đầy đủ thông tin chi tiết của một quyển sách.
 */
export default function BookDetailModal({ book, canEdit = true, onClose, onEdit, onDelete }) {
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
  const genresDisplay = book.genres?.length ? book.genres.join(' · ') : 'Chưa gắn thể loại';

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
              <h3 className="detail-title">{book.title}</h3>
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
                    {book.publisher ? book.publisher : 'Chưa cập nhật'}
                  </span>
                </div>

                <div className="detail-meta-item">
                  <span className="detail-meta-label">Thể loại</span>
                  <span className="detail-meta-value">{genresDisplay}</span>
                </div>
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
