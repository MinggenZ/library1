import { BookOpen, Headphones } from 'lucide-react';
import libraryHeroImg from '../assets/images/library_hero_banner_1798133586500.jpg';
import { getReadingProgressSummary } from '../utils/bookHelpers.js';

/**
 * Dải mở đầu gọn gàng: hiển thị tên thư viện, số liệu trực tiếp từ kệ sách,
 * lối mở nhanh sách đang đọc và nút cuộn xuống góc nghe nhạc.
 */
export default function LibraryHero({
  userName = '',
  stats,
  favoriteCount = 0,
  isOwnLibrary = true,
  sharedOwnerLabel = '',
  readingBook = null,
  onOpenBook,
}) {
  const shortName = userName ? userName.trim().split(/\s+/).slice(-1)[0] : '';
  const heading = isOwnLibrary
    ? shortName
      ? `Kệ sách của ${shortName}`
      : 'Kệ sách của bạn'
    : `Thư viện của ${sharedOwnerLabel}`;

  const readingProgress = readingBook ? getReadingProgressSummary(readingBook) : null;

  const handleScrollToMusic = () => {
    const el = document.getElementById('music-deck');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  return (
    <section className="library-hero" aria-label="Tổng quan thư viện sách">
      <div className="library-hero-content">
        <h2 className="library-hero-title">{heading}</h2>

        <p className="library-hero-summary tabular-nums">
          <span>{stats.total ?? 0} quyển</span>
          <span aria-hidden="true">·</span>
          <span>{stats.da_doc ?? 0} đã đọc</span>
          <span aria-hidden="true">·</span>
          <span>{stats.dang_doc ?? 0} đang đọc</span>
          <span aria-hidden="true">·</span>
          <span>{favoriteCount} yêu thích</span>
        </p>

        <div className="library-hero-actions">
          {readingBook && onOpenBook && (
            <button
              type="button"
              className="hero-reading-link"
              onClick={() => onOpenBook(readingBook)}
              title={`Mở chi tiết sách đang đọc: ${readingBook.title}`}
            >
              <BookOpen size={15} strokeWidth={1.9} aria-hidden="true" />
              <span className="hero-reading-title">Đọc tiếp: {readingBook.title}</span>
              {readingProgress?.percent !== null && (
                <span className="hero-reading-pct tabular-nums">
                  {readingProgress.percent}%
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            className="hero-anchor-link"
            onClick={handleScrollToMusic}
          >
            <Headphones size={15} strokeWidth={1.9} aria-hidden="true" />
            <span>Nghe nhạc đọc sách</span>
          </button>
        </div>
      </div>

      <div className="library-hero-media" aria-hidden="true">
        <img
          src={libraryHeroImg}
          alt=""
          className="library-hero-img"
          referrerPolicy="no-referrer"
        />
        <div className="library-hero-scrim" />
      </div>
    </section>
  );
}
