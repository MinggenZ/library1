import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { isSafeCoverUrl } from '../utils/bookHelpers.js';

const CLOTH_COVER_VARIANTS = ['forest', 'navy', 'burgundy', 'ochre', 'plum', 'olive'];

function getCoverVariant(title = '') {
  let hash = 0;
  for (let i = 0; i < title.length; i += 1) {
    hash = (hash * 31 + title.charCodeAt(i)) >>> 0;
  }
  return CLOTH_COVER_VARIANTS[hash % CLOTH_COVER_VARIANTS.length];
}

/**
 * Hiển thị ảnh bìa sách.
 * Nếu link ảnh trống, không hợp lệ hoặc tải bị lỗi sẽ tự động chuyển sang bìa vải màu cổ điển.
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

  const variant = getCoverVariant(title);

  return (
    <div
      className={`book-cover-fallback book-cover-fallback--${variant}`}
      aria-label={`Bìa thay thế cho sách ${title}`}
    >
      <div className="book-cover-fallback-inner">
        <span className="book-cover-fallback-icon" aria-hidden="true">
          <BookOpen size={19} strokeWidth={1.7} />
        </span>
        <div>
          <div className="book-cover-fallback-title">{title}</div>
          <div className="book-cover-fallback-author">{author}</div>
        </div>
      </div>
    </div>
  );
}
