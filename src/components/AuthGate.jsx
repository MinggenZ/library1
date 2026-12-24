import { BookMarked, LogIn, Moon, Sun } from 'lucide-react';
import authReadingImg from '../assets/images/auth_reading_corner_1798133584090.jpg';

/**
 * Màn hình đăng nhập Google theo bố cục 2 cột gọn gàng:
 * ảnh góc đọc sách bên trái và khu vực đăng nhập rõ ràng bên phải.
 */
export default function AuthGate({ onSignIn, isSigningIn, authError, theme, onToggleTheme }) {
  const isDark = theme === 'dark';

  return (
    <div className="auth-screen">
      {onToggleTheme && (
        <button
          type="button"
          className="theme-toggle-btn auth-theme-toggle"
          onClick={onToggleTheme}
          title={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          aria-label={isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          aria-pressed={isDark}
        >
          {isDark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />}
        </button>
      )}

      <div className="auth-split-card">
        <div className="auth-media" aria-hidden="true">
          <img
            src={authReadingImg}
            alt=""
            className="auth-media-img"
            referrerPolicy="no-referrer"
          />
        </div>

        <div className="auth-content">
          <div className="auth-logo" aria-hidden="true">
            <BookMarked size={22} strokeWidth={1.9} />
          </div>
          <h1 className="auth-title">Thư viện sách cá nhân</h1>
          <p className="auth-desc">
            Lưu trữ kệ sách, theo dõi tiến độ đọc, đánh dấu cuốn yêu thích và nghe nhạc nền đồng
            bộ trên tài khoản Google của bạn.
          </p>

          {authError && (
            <div className="auth-error" role="alert">
              {authError}
            </div>
          )}

          <button
            type="button"
            className="btn btn-primary auth-submit-btn"
            onClick={onSignIn}
            disabled={isSigningIn}
          >
            <LogIn size={18} aria-hidden="true" />
            <span>{isSigningIn ? 'Đang kết nối...' : 'Đăng nhập với Google'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
