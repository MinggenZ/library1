import {
  AudioLines,
  BookMarked,
  Dices,
  Headphones,
  LogOut,
  Moon,
  Plus,
  Search,
  Share2,
  Sun,
  X,
} from 'lucide-react';
import PWAInstallButton from './PWAInstallButton.jsx';

/**
 * Thanh đầu trang gồm: Logo thư viện, ô tìm kiếm nhanh và cụm hành động
 * (PWA, Nghe nhạc, Ngẫu nhiên, Chia sẻ, Chuyển giao diện Sáng/Tối, Thêm sách, Đăng xuất).
 */
export default function HeaderBar({
  searchQuery,
  onSearchChange,
  onAddClick,
  onRandomClick,
  canPickRandom,
  onMusicClick,
  isMusicOpen = false,
  isMusicPlaying = false,
  canEdit = true,
  isOwnLibrary = true,
  shareCount = 0,
  onShareClick,
  theme,
  onToggleTheme,
  userEmail,
  onSignOut,
}) {
  const isDark = theme === 'dark';

  return (
    <header className="site-header">
      <div className="container header-inner">
        <a
          href="/"
          className="brand-link"
          onClick={(e) => {
            e.preventDefault();
            onSearchChange('');
          }}
        >
          <span className="brand-icon" aria-hidden="true">
            <BookMarked size={19} strokeWidth={2} />
          </span>
          <h1 className="brand-title">Thư viện sách cá nhân</h1>
        </a>

        <div className="header-search" role="search">
          <span className="search-icon" aria-hidden="true">
            <Search size={17} />
          </span>
          <input
            type="search"
            className="search-input"
            placeholder="Tìm tiêu đề, tác giả hoặc nhà phát hành..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            aria-label="Tìm kiếm sách theo tiêu đề, tác giả hoặc nhà phát hành"
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear-btn"
              onClick={() => onSearchChange('')}
              aria-label="Xóa từ khóa tìm kiếm"
              title="Xóa tìm kiếm"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="header-actions">
          <PWAInstallButton />

          {onMusicClick && (
            <button
              type="button"
              className={`btn btn-secondary ${
                isMusicOpen || isMusicPlaying ? 'btn-music-active' : ''
              }`}
              onClick={onMusicClick}
              aria-pressed={isMusicOpen}
              title="Mở trình phát nhạc"
              aria-label="Mở trình phát nhạc"
            >
              {isMusicPlaying ? (
                <AudioLines size={17} strokeWidth={2} aria-hidden="true" />
              ) : (
                <Headphones size={17} strokeWidth={2} aria-hidden="true" />
              )}
              <span className="header-btn-label">Nghe nhạc</span>
            </button>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            onClick={onRandomClick}
            disabled={!canPickRandom}
            title="Chọn ngẫu nhiên 1 quyển sách"
            aria-label="Chọn ngẫu nhiên 1 quyển sách"
          >
            <Dices size={17} strokeWidth={2} aria-hidden="true" />
            <span className="header-btn-label">Ngẫu nhiên</span>
          </button>

          {isOwnLibrary && onShareClick && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onShareClick}
              title="Chia sẻ thư viện cho tài khoản Google khác"
              aria-label="Chia sẻ thư viện"
            >
              <Share2 size={16} strokeWidth={2} aria-hidden="true" />
              <span className="header-btn-label">
                Chia sẻ{shareCount > 0 ? ` (${shareCount})` : ''}
              </span>
            </button>
          )}

          <button
            type="button"
            className="theme-toggle-btn"
            onClick={onToggleTheme}
            title={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            aria-pressed={isDark}
          >
            {isDark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
          </button>

          {canEdit && (
            <button type="button" className="btn btn-primary" onClick={onAddClick}>
              <Plus size={18} strokeWidth={2.2} aria-hidden="true" />
              <span>Thêm sách</span>
            </button>
          )}

          {onSignOut && (
            <button
              type="button"
              className="icon-btn"
              onClick={onSignOut}
              title={userEmail ? `Đăng xuất (${userEmail})` : 'Đăng xuất'}
              aria-label="Đăng xuất tài khoản"
            >
              <LogOut size={17} />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
