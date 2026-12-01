import { BookMarked, LogIn, Moon, Sun } from 'lucide-react';

/**
 * Màn hình đăng nhập Google khi người dùng chưa xác thực.
 * Giúp đồng bộ và bảo vệ tủ sách riêng tư trên cả máy tính lẫn điện thoại.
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

      <div className="auth-card">
        <div className="auth-logo" aria-hidden="true">
          <BookMarked size={26} strokeWidth={2} />
        </div>
        <h1 className="auth-title">Thư viện sách cá nhân</h1>
        <p className="auth-desc">
          Đăng nhập bằng tài khoản Google để lưu trữ và đồng bộ tủ sách của riêng bạn giữa điện
          thoại và máy tính mọi lúc mọi nơi.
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
  );
}
