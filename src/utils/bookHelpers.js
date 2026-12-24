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
  { value: 'favorites_first', label: 'Yêu thích lên đầu' },
  { value: 'oldest', label: 'Cũ nhất trước' },
  { value: 'title_asc', label: 'Tên sách (A → Z)' },
  { value: 'title_desc', label: 'Tên sách (Z → A)' },
  { value: 'rating_desc', label: 'Đánh giá cao nhất' },
  { value: 'rating_asc', label: 'Đánh giá thấp nhất' },
  { value: 'printYear_desc', label: 'Năm in mới nhất' },
  { value: 'printYear_asc', label: 'Năm in cũ nhất' },
];

// Bảng màu thống nhất giữa biểu đồ nhà phát hành và highlight trên từng quyển sách
const PUBLISHER_CHART_COLORS = [
  '#16805a', // Xanh ngọc lục bảo
  '#e07a24', // Cam hổ phách
  '#2563eb', // Xanh dương cobalt
  '#d93052', // Đỏ hoa hồng
  '#0891b2', // Xanh ngọc biển
  '#8b5cf6', // Tím oải hương đậm
  '#ca8a04', // Vàng nghệ
  '#65a30d', // Xanh chanh dịu
  '#c026d3', // Hồng tím berry
  '#dc2626', // Đỏ son
  '#0f766e', // Xanh cổ vịt
  '#475569', // Xám đá
];

const PUBLISHER_UNASSIGNED_COLOR = '#94a3b8';

function resolveSliceColor(key, index) {
  if (key === '__none__') return PUBLISHER_UNASSIGNED_COLOR;
  if (index < PUBLISHER_CHART_COLORS.length) return PUBLISHER_CHART_COLORS[index];
  const hue = (index * 47) % 360;
  return `hsl(${hue}, 52%, 44%)`;
}

/**
 * Thống kê danh sách nhà phát hành kèm màu tương ứng như biểu đồ và trả về Map tra cứu nhanh theo tên.
 */
export function buildPublisherSlices(books) {
  const map = new Map();
  const list = Array.isArray(books) ? books : [];

  for (const book of list) {
    const rawName = (book?.publisher || '').trim();
    const key = rawName ? rawName.toLowerCase() : '__none__';
    const label = rawName || 'Chưa cập nhật';

    if (!map.has(key)) {
      map.set(key, {
        key,
        label,
        value: rawName ? rawName : '__none__',
        count: 0,
        totalPrice: 0,
      });
    }

    const entry = map.get(key);
    entry.count += 1;
    entry.totalPrice += Number(book?.price) || 0;
  }

  const sorted = Array.from(map.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    if (b.totalPrice !== a.totalPrice) return b.totalPrice - a.totalPrice;
    return a.label.localeCompare(b.label, 'vi');
  });

  const totalBooks = list.length || 1;
  let colorCursor = 0;
  const colorMap = new Map();

  const slices = sorted.map((row) => {
    const color =
      row.key === '__none__'
        ? PUBLISHER_UNASSIGNED_COLOR
        : resolveSliceColor(row.key, colorCursor++);
    const percentage = Math.round((row.count / totalBooks) * 1000) / 10;
    colorMap.set(row.key, color);
    return {
      ...row,
      color,
      percentage,
    };
  });

  return { slices, colorMap };
}

/**
 * Lấy mã màu highlight của một nhà phát hành khớp với màu trong biểu đồ.
 */
export function getPublisherColor(publisherName, colorMap) {
  if (!colorMap || typeof colorMap.get !== 'function') return '';
  const cleaned = (publisherName || '').trim().toLowerCase();
  if (!cleaned) return '';
  return colorMap.get(cleaned) || '';
}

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
 * Định dạng tổng thời gian đọc (phút) sang tiếng Việt dễ đọc (ví dụ: 95 -> "1 giờ 35 phút").
 */
export function formatReadingDuration(totalMinutes) {
  if (totalMinutes === null || totalMinutes === undefined || totalMinutes === '') return '';
  const mins = Math.trunc(Number(totalMinutes));
  if (!Number.isFinite(mins) || mins < 0) return '';
  if (mins === 0) return '0 phút';
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours === 0) return `${rem} phút`;
  if (rem === 0) return `${hours} giờ`;
  return `${hours} giờ ${rem} phút`;
}

/**
 * Định dạng rút gọn thời gian đọc cho thẻ sách (ví dụ: 95 -> "1g 35p").
 */
export function formatReadingDurationShort(totalMinutes) {
  if (totalMinutes === null || totalMinutes === undefined || totalMinutes === '') return '';
  const mins = Math.trunc(Number(totalMinutes));
  if (!Number.isFinite(mins) || mins < 0) return '';
  if (mins === 0) return '0p';
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours === 0) return `${rem}p`;
  if (rem === 0) return `${hours}g`;
  return `${hours}g ${rem}p`;
}

/**
 * Tổng hợp tiến độ đọc (trang & thời gian) của một quyển sách.
 */
export function getReadingProgressSummary(book) {
  const currentPage =
    typeof book?.currentPage === 'number' && Number.isFinite(book.currentPage)
      ? book.currentPage
      : null;
  const totalPages =
    typeof book?.totalPages === 'number' && Number.isFinite(book.totalPages) && book.totalPages > 0
      ? book.totalPages
      : null;
  const readingMinutes =
    typeof book?.readingMinutes === 'number' && Number.isFinite(book.readingMinutes)
      ? book.readingMinutes
      : null;

  let percent = null;
  if (currentPage !== null && totalPages) {
    percent = Math.min(100, Math.max(0, Math.round((currentPage / totalPages) * 100)));
  }

  let pageLabel = '';
  if (currentPage !== null && totalPages) {
    pageLabel = `Trang ${currentPage}/${totalPages}`;
  } else if (currentPage !== null) {
    pageLabel = `Trang ${currentPage}`;
  } else if (totalPages) {
    pageLabel = `${totalPages} trang`;
  }

  const durationLabel = formatReadingDuration(readingMinutes);
  const shortDurationLabel = formatReadingDurationShort(readingMinutes);
  const hasAny = currentPage !== null || totalPages !== null || readingMinutes !== null;

  return {
    hasAny,
    currentPage,
    totalPages,
    percent,
    readingMinutes,
    pageLabel,
    durationLabel,
    shortDurationLabel,
  };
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

  if (form.printYear !== '' && form.printYear !== null && form.printYear !== undefined) {
    const yearNum = Number(form.printYear);
    if (!Number.isFinite(yearNum) || !Number.isInteger(yearNum) || yearNum < 1000 || yearNum > 2100) {
      errors.printYear = 'Năm in phải là số nguyên từ 1000 đến 2100.';
    }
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

  let validCurrentPage = null;
  if (form.currentPage !== '' && form.currentPage !== null && form.currentPage !== undefined) {
    const pageNum = Number(form.currentPage);
    if (!Number.isFinite(pageNum) || !Number.isInteger(pageNum) || pageNum < 0 || pageNum > 100000) {
      errors.currentPage = 'Trang đang đọc phải là số nguyên từ 0 đến 100.000.';
    } else {
      validCurrentPage = pageNum;
    }
  }

  let validTotalPages = null;
  if (form.totalPages !== '' && form.totalPages !== null && form.totalPages !== undefined) {
    const totalNum = Number(form.totalPages);
    if (!Number.isFinite(totalNum) || !Number.isInteger(totalNum) || totalNum < 1 || totalNum > 100000) {
      errors.totalPages = 'Tổng số trang phải là số nguyên từ 1 đến 100.000.';
    } else {
      validTotalPages = totalNum;
    }
  }

  if (validCurrentPage !== null && validTotalPages !== null && validCurrentPage > validTotalPages) {
    errors.currentPage = 'Trang đang đọc không được vượt quá tổng số trang.';
  }

  if (form.readingMinutes !== '' && form.readingMinutes !== null && form.readingMinutes !== undefined) {
    const minsNum = Number(form.readingMinutes);
    if (!Number.isFinite(minsNum) || !Number.isInteger(minsNum) || minsNum < 0 || minsNum > 1000000) {
      errors.readingMinutes = 'Thời gian đọc phải là số nguyên không âm.';
    }
  }

  return errors;
}
