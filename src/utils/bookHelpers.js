/**
 * Các hàm tiện ích dùng chung ở frontend: định dạng tiền VNĐ, định dạng ngày tháng,
 * nén ảnh bìa tải lên và kiểm tra (validate) dữ liệu form sách trước khi gửi.
 */

export const MAX_COVER_URL_LENGTH = 150000;
export const LIMITED_TAG = 'Limited';
const BASE64_RASTER_REGEX = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

/**
 * Kiểm tra xem danh sách thể loại/tag có chứa nhãn "Limited" hay không (không phân biệt hoa thường).
 */
export function hasLimitedGenre(genres) {
  if (!Array.isArray(genres)) return false;
  return genres.some((item) => {
    if (typeof item !== 'string') return false;
    const normalized = item.trim().toLowerCase();
    return normalized === 'limited' || normalized === 'limited edition';
  });
}

/**
 * Kiểm tra một quyển sách có gắn tag Limited hay không để áp dụng giao diện thẻ đặc biệt.
 */
export function isLimitedBook(book) {
  return hasLimitedGenre(book?.genres);
}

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
 * Kiểm tra link ảnh bìa an toàn: cho phép trống, đường dẫn nội bộ /src/assets/,
 * URL http/https hoặc chuỗi ảnh raster JPEG/PNG/WebP base64 trong giới hạn dung lượng.
 */
export function isSafeCoverUrl(url) {
  const trimmed = (url || '').trim();
  if (!trimmed) return true;
  if (trimmed.length > MAX_COVER_URL_LENGTH) return false;

  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/assets/')) {
    return !trimmed.includes('..');
  }

  if (BASE64_RASTER_REGEX.test(trimmed)) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Nén và thu gọn kích thước ảnh bìa người dùng chọn/kéo thả bằng Canvas
 * để ảnh nhẹ (~25-50KB), tải nhanh trên điện thoại và lưu vừa vặn trong Firestore.
 */
export function compressCoverImageFile(file) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      reject(new Error('Vui lòng chọn đúng tệp hình ảnh (JPG, PNG, WebP).'));
      return;
    }

    if (file.type === 'image/svg+xml') {
      reject(new Error('Vui lòng chọn ảnh chụp hoặc ảnh JPG, PNG, WebP thay cho tệp SVG.'));
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const maxWidth = 380;
        const maxHeight = 520;
        const scale = Math.min(1, maxWidth / img.width, maxHeight / img.height);
        const targetWidth = Math.max(1, Math.round(img.width * scale));
        const targetHeight = Math.max(1, Math.round(img.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;

        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
        }

        // Phủ nền trắng trước khi vẽ để ảnh PNG nền trong suốt không bị nền đen khi xuất JPEG
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

        let quality = 0.8;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);

        while (dataUrl.length > 130000 && quality > 0.45) {
          quality -= 0.1;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }

        if (dataUrl.length > MAX_COVER_URL_LENGTH) {
          reject(new Error('Ảnh sau khi nén vẫn quá lớn, vui lòng chọn ảnh khác nhỏ hơn.'));
          return;
        }

        resolve(dataUrl);
      } catch (err) {
        reject(err instanceof Error ? err : new Error('Không thể xử lý tệp ảnh này.'));
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể đọc tệp ảnh này. Vui lòng thử ảnh khác.'));
    };

    img.src = objectUrl;
  });
}

/**
 * Kết xuất vùng ảnh đã xoay, thu phóng và căn chỉnh vào Canvas rồi nén thành JPEG dưới 150KB.
 */
export function exportCroppedCoverCanvas(
  img,
  { boxWidth, boxHeight, rotation = 0, zoom = 1, panX = 0, panY = 0, aspectRatio = 3 / 4 }
) {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (!natW || !natH || !boxWidth || !boxHeight) {
    throw new Error('Không thể đọc kích thước ảnh để cắt.');
  }

  const normalizedRot = ((rotation % 360) + 360) % 360;
  const rotW = normalizedRot % 180 === 0 ? natW : natH;
  const rotH = normalizedRot % 180 === 0 ? natH : natW;

  const baseScale = Math.max(boxWidth / rotW, boxHeight / rotH);
  const effectiveScale = baseScale * zoom;

  const outWidth = aspectRatio > 1 ? 440 : 380;
  const outHeight = Math.round(outWidth / aspectRatio);
  const outFactor = outWidth / boxWidth;

  const canvas = document.createElement('canvas');
  canvas.width = outWidth;
  canvas.height = outHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.');
  }

  // Phủ nền trắng trước khi vẽ để ảnh PNG nền trong suốt không bị nền đen
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, outWidth, outHeight);

  ctx.save();
  ctx.translate(outWidth / 2 + panX * outFactor, outHeight / 2 + panY * outFactor);
  ctx.rotate((normalizedRot * Math.PI) / 180);
  const drawScale = effectiveScale * outFactor;
  ctx.scale(drawScale, drawScale);
  ctx.drawImage(img, -natW / 2, -natH / 2, natW, natH);
  ctx.restore();

  let quality = 0.84;
  let dataUrl = canvas.toDataURL('image/jpeg', quality);

  while (dataUrl.length > 130000 && quality > 0.45) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }

  if (dataUrl.length > MAX_COVER_URL_LENGTH) {
    throw new Error('Ảnh sau khi cắt vẫn quá lớn, vui lòng thử khung nhỏ hơn.');
  }

  return dataUrl;
}

/**
 * Kiểm tra dữ liệu biểu mẫu thêm/sửa sách trước khi gửi lên Firestore.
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

  const publisher = (form.publisher || '').trim();
  if (publisher.length > 150) {
    errors.publisher = 'Tên nhà phát hành không được vượt quá 150 ký tự.';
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
  if (coverUrl.length > MAX_COVER_URL_LENGTH) {
    errors.coverUrl = 'Ảnh bìa vượt quá dung lượng cho phép.';
  } else if (!isSafeCoverUrl(coverUrl)) {
    errors.coverUrl = 'Ảnh bìa không hợp lệ. Hãy chọn ảnh hoặc dán link http(s).';
  }

  if (Array.isArray(form.genres) && form.genres.length > 15) {
    errors.genres = 'Mỗi quyển sách chỉ nên có tối đa 15 thể loại.';
  }

  if ((form.notes || '').length > 2000) {
    errors.notes = 'Ghi chú không được vượt quá 2000 ký tự.';
  }

  return errors;
}
