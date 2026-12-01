import { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, PieChart } from 'lucide-react';

// Bảng màu hài hòa với tông trắng - xanh rêu của thư viện
const CHART_COLORS = [
  '#1e4d3b', // Xanh rêu chủ đạo
  '#2f7a5e', // Xanh ngọc trầm
  '#d97706', // Vàng hổ phách
  '#2563eb', // Xanh dương
  '#0f766e', // Xanh cổ vịt
  '#7c3aed', // Tím nhẹ
  '#db2777', // Hồng sẫm
  '#65a30d', // Xanh ô liu
  '#0284c7', // Xanh da trời
  '#dc2626', // Đỏ san hô
  '#475569', // Xám đá
  '#b45309', // Nâu đồng
];

const UNASSIGNED_COLOR = '#94a3b8';

function getSliceColor(row, index) {
  if (row.key === '__none__') return UNASSIGNED_COLOR;
  if (index < CHART_COLORS.length) return CHART_COLORS[index];
  const hue = (index * 47) % 360;
  return `hsl(${hue}, 52%, 44%)`;
}

/**
 * Biểu đồ hình tròn (donut) thống kê tỷ lệ sách và tổng tiền theo nhà phát hành.
 * Hỗ trợ di chuột xem chi tiết và bấm trực tiếp vào lát cắt hoặc chú giải để lọc sách.
 */
export default function PublisherChart({ books, activePublisher, onSelectPublisher }) {
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [hoveredKey, setHoveredKey] = useState('');

  const publisherSlices = useMemo(() => {
    const map = new Map();

    for (const book of books) {
      const rawName = (book.publisher || '').trim();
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
      entry.totalPrice += Number(book.price) || 0;
    }

    const sorted = Array.from(map.values()).sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      if (b.totalPrice !== a.totalPrice) return b.totalPrice - a.totalPrice;
      return a.label.localeCompare(b.label, 'vi');
    });

    const totalBooks = books.length || 1;
    let colorCursor = 0;

    return sorted.map((row) => {
      const color =
        row.key === '__none__'
          ? UNASSIGNED_COLOR
          : getSliceColor(row, colorCursor++);
      const percentage = Math.round((row.count / totalBooks) * 1000) / 10;
      return {
        ...row,
        color,
        percentage,
      };
    });
  }, [books]);

  if (!books.length) return null;

  const totalBooks = books.length;
  const radius = 68;
  const center = 110;
  const circumference = 2 * Math.PI * radius;
  const sliceGap = publisherSlices.length > 1 ? 1.8 : 0;

  let accumulatedOffset = 0;
  const renderedSlices = publisherSlices.map((slice) => {
    const rawLength = (slice.count / totalBooks) * circumference;
    const dashLength =
      publisherSlices.length > 1 ? Math.max(rawLength - sliceGap, 1.5) : rawLength;
    const dashOffset = -accumulatedOffset;
    accumulatedOffset += rawLength;

    const isSelected =
      Boolean(activePublisher) &&
      activePublisher.toLowerCase() === slice.value.toLowerCase();
    const isHovered = hoveredKey === slice.key;

    return {
      ...slice,
      dashLength,
      dashOffset,
      isSelected,
      isHovered,
    };
  });

  const focusedSlice =
    renderedSlices.find((item) => item.isHovered) ||
    renderedSlices.find((item) => item.isSelected) ||
    null;

  return (
    <section className="publisher-chart-card" aria-label="Biểu đồ nhà phát hành">
      <div className="publisher-chart-header">
        <div className="publisher-chart-heading">
          <span className="publisher-chart-icon" aria-hidden="true">
            <PieChart size={17} />
          </span>
          <div>
            <h2 className="publisher-chart-title">Nhà phát hành trong thư viện</h2>
            <p className="publisher-chart-sub tabular-nums">
              {publisherSlices.length} nhóm nhà phát hành · Nhấn vào biểu đồ hoặc danh sách để lọc
            </p>
          </div>
        </div>

        <div className="publisher-chart-actions">
          {activePublisher && (
            <button
              type="button"
              className="reset-filter-link"
              onClick={() => onSelectPublisher('')}
            >
              Bỏ lọc NPH
            </button>
          )}
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setIsCollapsed((prev) => !prev)}
            aria-expanded={!isCollapsed}
          >
            {isCollapsed ? (
              <>
                <ChevronDown size={15} aria-hidden="true" />
                <span>Mở biểu đồ</span>
              </>
            ) : (
              <>
                <ChevronUp size={15} aria-hidden="true" />
                <span>Thu gọn</span>
              </>
            )}
          </button>
        </div>
      </div>

      {!isCollapsed && (
        <div className="publisher-pie-layout">
          <div className="publisher-pie-wrap">
            <svg
              className="publisher-pie-svg"
              viewBox="0 0 220 220"
              role="img"
              aria-label={`Biểu đồ hình tròn phân bố ${totalBooks} cuốn sách theo nhà phát hành`}
            >
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke="var(--bg-muted)"
                strokeWidth="44"
              />
              <g transform={`rotate(-90 ${center} ${center})`}>
                {renderedSlices.map((slice) => {
                  const hasActiveFilter = Boolean(activePublisher);
                  const dimmed =
                    (hasActiveFilter && !slice.isSelected && !slice.isHovered) ||
                    (Boolean(hoveredKey) && !slice.isHovered);

                  return (
                    <circle
                      key={slice.key}
                      cx={center}
                      cy={center}
                      r={radius}
                      fill="none"
                      stroke={slice.color}
                      strokeWidth={slice.isSelected || slice.isHovered ? 48 : 42}
                      strokeDasharray={`${slice.dashLength} ${circumference}`}
                      strokeDashoffset={slice.dashOffset}
                      className="publisher-pie-slice"
                      style={{ opacity: dimmed ? 0.35 : 1 }}
                      tabIndex={0}
                      role="button"
                      aria-label={`${slice.label}: ${slice.count} quyển (${slice.percentage}%)`}
                      aria-pressed={slice.isSelected}
                      onMouseEnter={() => setHoveredKey(slice.key)}
                      onMouseLeave={() => setHoveredKey('')}
                      onFocus={() => setHoveredKey(slice.key)}
                      onBlur={() => setHoveredKey('')}
                      onClick={() =>
                        onSelectPublisher(slice.isSelected ? '' : slice.value)
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectPublisher(slice.isSelected ? '' : slice.value);
                        }
                      }}
                    />
                  );
                })}
              </g>
            </svg>

            <div className="publisher-pie-center" aria-live="polite">
              {focusedSlice ? (
                <>
                  <span className="publisher-pie-center-label" title={focusedSlice.label}>
                    {focusedSlice.label}
                  </span>
                  <strong className="publisher-pie-center-value tabular-nums">
                    {focusedSlice.count} quyển
                  </strong>
                  <span className="publisher-pie-center-sub tabular-nums">
                    {focusedSlice.percentage}%
                  </span>
                </>
              ) : (
                <>
                  <span className="publisher-pie-center-label">Tổng thư viện</span>
                  <strong className="publisher-pie-center-value tabular-nums">
                    {totalBooks} quyển
                  </strong>
                  <span className="publisher-pie-center-sub tabular-nums">
                    {publisherSlices.length} NPH
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="publisher-legend-list" role="list">
            {renderedSlices.map((slice) => {
              const priceLabel =
                new Intl.NumberFormat('vi-VN').format(slice.totalPrice) + ' ₫';

              return (
                <button
                  key={slice.key}
                  type="button"
                  role="listitem"
                  className={`publisher-legend-row ${
                    slice.isSelected ? 'publisher-legend-row--active' : ''
                  }`}
                  onMouseEnter={() => setHoveredKey(slice.key)}
                  onMouseLeave={() => setHoveredKey('')}
                  onClick={() =>
                    onSelectPublisher(slice.isSelected ? '' : slice.value)
                  }
                  aria-pressed={slice.isSelected}
                >
                  <span
                    className="publisher-legend-swatch"
                    style={{ backgroundColor: slice.color }}
                    aria-hidden="true"
                  />
                  <span className="publisher-legend-name" title={slice.label}>
                    {slice.label}
                  </span>
                  <span className="publisher-legend-metrics tabular-nums">
                    <strong>{slice.count}</strong> quyển ({slice.percentage}%) · {priceLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
