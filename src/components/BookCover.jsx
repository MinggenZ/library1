import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { isSafeCoverUrl } from '../utils/bookHelpers.js';

/**
 * Hiển thị ảnh bìa sách.
 * Nếu link ảnh trống, không hợp lệ hoặc tải bị lỗi sẽ tự động chuyển sang bìa thay thế tối giản.
 */
export default function BookCover({
  coverUrl,
  title,
  author,
  className = '',
  loading = 'lazy',
}) {
  const [hasError, setHasError] = useState(false);

  // Đặt lại trạng thái lỗi khi link ảnh bìa thay đổi
  useEffect(() => {
    setHasError(false);
  }, [coverUrl]);

  const trimmedUrl = (coverUrl || '').trim();
  const canRenderImage = Boolean(trimmedUrl) && isSafeCoverUrl(trimmedUrl) && !hasError;

  if (canRenderImage) {
    return (
      <img
        src={trimmedUrl}
        alt={`Bìa sách ${title}`}
        className={`book-cover-img ${className}`.trim()}
        referrerPolicy="no-referrer"
        loading={loading}
        onError={() => setHasError(true)}
      />
    );
  }

  return (
    <div className="book-cover-fallback" aria-label={`Bìa thay thế cho sách ${title}`}>
      <div className="book-cover-fallback-inner">
        <span className="book-cover-fallback-icon" aria-hidden="true">
          <BookOpen size={20} strokeWidth={1.75} />
        </span>
        <div>
          <div className="book-cover-fallback-title">{title}</div>
          <div className="book-cover-fallback-author">{author}</div>
        </div>
      </div>
    </div>
  );
}
