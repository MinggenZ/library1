/**
 * Các hàm tiện ích dùng chung ở frontend: định dạng tiền VNĐ, định dạng ngày tháng
 * và kiểm tra (validate) dữ liệu form sách trước khi gửi lên server.
 */

export const STATUS_LABELS = {
  chua_doc: 'Chưa đọc',
  dang_doc: 'Đang đọc',
  da_doc: 'Đã đọc',
};

export const STATUS_OPTIONS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'da_doc', label: 'Đã đọc' },
  { value: 'dang_doc', label: 'Đang đọc' },
  { value: 'chua_doc', label: 'Chưa đọc' },
];

export const SORT_OPTIONS = [
  { value: 'newest', label: 'Mới thêm gần đây' },
  { value: 'oldest', label: 'Cũ nhất trước' },
  { value: 'title_asc', label: 'Tên sách (A → Z)' },
  { value: 'title_desc', label: 'Tên sách (Z → A)' },
  { value: 'rating_desc', label: 'Đánh giá cao nhất' },
  { value: 'rating_asc', label: 'Đánh giá thấp nhất' },
];

/**
 * Định dạng số tiền sang chuẩn tiền tệ Việt Nam (ví dụ: 79000 -> "79.000 ₫").
 */
export function formatVND(amount) {
  const numeric = Number(amount);
  if (!Number.isFinite(numeric) || numeric <= 0) {
    return 'Chưa có giá';
  }
  return new Intl.NumberFormat('vi-VN').format(numeric) + ' ₫';
}

/**
 * Định dạng ngày ISO sang ngày tiếng Việt ngắn gọn (ví dụ: 30/11/2026).
 */
export function formatDateVN(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

/**
 * Kiểm tra link ảnh bìa ở phía frontend (cho phép trống, URL http/https hoặc ảnh nội bộ /src/assets/).
 */
export function isSafeCoverUrl(url) {
  const trimmed = (url || '').trim();
  if (!trimmed) return true;

  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return !trimmed.includes('..');
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Kiểm tra dữ liệu biểu mẫu thêm/sửa sách trước khi gửi API.
 */
export function validateBookForm(form) {
  const errors = {};

  const title = (form.title || '').trim();
  if (!title) {
    errors.title = 'Vui lòng nhập tiêu đề sách.';
  } else if (title.length > 200) {
    errors.title = 'Tiêu đề không được vượt quá 200 ký tự.';
  }

  const author = (form.author || '').trim();
  if (!author) {
    errors.author = 'Vui lòng nhập tên tác giả.';
  } else if (author.length > 150) {
    errors.author = 'Tên tác giả không được vượt quá 150 ký tự.';
  }

  if (!['chua_doc', 'dang_doc', 'da_doc'].includes(form.status)) {
    errors.status = 'Vui lòng chọn trạng thái đọc hợp lệ.';
  }

  if (form.rating !== null && form.rating !== '' && form.rating !== undefined) {
    const ratingNum = Number(form.rating);
    if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
      errors.rating = 'Đánh giá chỉ nhận từ 1 đến 5 sao.';
    }
  }

  if (form.price !== '' && form.price !== null && form.price !== undefined) {
    const priceNum = Number(form.price);
    if (!Number.isFinite(priceNum) || priceNum < 0 || !Number.isInteger(priceNum)) {
      errors.price = 'Giá tiền theo bìa phải là số nguyên không âm (VNĐ).';
    } else if (priceNum > 100000000) {
      errors.price = 'Giá bìa không được vượt quá 100.000.000 VNĐ.';
    }
  }

  const coverUrl = (form.coverUrl || '').trim();
  if (!isSafeCoverUrl(coverUrl)) {
    errors.coverUrl = 'Link ảnh bìa phải bắt đầu bằng http:// hoặc https://.';
  }

  if (Array.isArray(form.genres) && form.genres.length > 15) {
    errors.genres = 'Mỗi quyển sách chỉ nên có tối đa 15 thể loại.';
  }

  if ((form.notes || '').length > 2000) {
    errors.notes = 'Ghi chú không được vượt quá 2000 ký tự.';
  }

  return errors;
}
