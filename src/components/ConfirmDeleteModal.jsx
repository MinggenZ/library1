import { useEffect } from 'react';
import { X } from 'lucide-react';

/**
 * Hộp thoại xác nhận trước khi xóa một quyển sách khỏi SQLite.
 */
export default function ConfirmDeleteModal({ book, isDeleting, onCancel, onConfirm }) {
  useEffect(() => {
    if (!book) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isDeleting) onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [book, isDeleting, onCancel]);

  if (!book) return null;

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isDeleting) onCancel();
      }}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      aria-describedby="confirm-delete-desc"
    >
      <div className="modal-panel modal-panel--sm">
        <div className="modal-header">
          <h2 id="confirm-delete-title" className="modal-title">
            Xác nhận xóa sách
          </h2>
          <button
            type="button"
            className="icon-btn"
            onClick={onCancel}
            disabled={isDeleting}
            aria-label="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          <p id="confirm-delete-desc" style={{ margin: 0, lineHeight: 1.6 }}>
            Bạn có chắc chắn muốn xóa quyển sách <strong>{book.title}</strong> của tác giả{' '}
            <strong>{book.author}</strong> khỏi thư viện? Hành động này không thể hoàn tác.
          </p>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onCancel}
            disabled={isDeleting}
          >
            Giữ lại
          </button>
          <button
            type="button"
            className="btn btn-danger btn-sm"
            onClick={onConfirm}
            disabled={isDeleting}
          >
            {isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}
          </button>
        </div>
      </div>
    </div>
  );
}
