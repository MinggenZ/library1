import { Component } from 'react';

/**
 * Bắt lỗi runtime hoặc lỗi phân quyền Firestore để hiển thị màn hình khôi phục gọn gàng.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : 'Đã xảy ra lỗi không mong muốn.',
    };
  }

  componentDidCatch(error, errorInfo) {
    console.error('App ErrorBoundary:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="auth-screen">
          <div className="auth-card">
            <h1 className="auth-title">Có lỗi xảy ra khi tải dữ liệu</h1>
            <p className="auth-desc">
              Vui lòng thử tải lại trang hoặc đăng nhập lại để tiếp tục quản lý tủ sách của bạn.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.location.reload()}
            >
              Tải lại ứng dụng
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
