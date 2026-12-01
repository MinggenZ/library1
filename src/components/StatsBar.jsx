/**
 * Dải thống kê 5 chỉ số ở đầu trang:
 * Tổng số sách, Đã đọc, Đang đọc, Chưa đọc và Tổng số tiền (giá bìa VNĐ).
 */
export default function StatsBar({ stats, activeStatus, onSelectStatus }) {
  const readingItems = [
    { key: 'all', label: 'Tổng số sách', value: stats.total ?? 0 },
    { key: 'da_doc', label: 'Đã đọc', value: stats.da_doc ?? 0 },
    { key: 'dang_doc', label: 'Đang đọc', value: stats.dang_doc ?? 0 },
    { key: 'chua_doc', label: 'Chưa đọc', value: stats.chua_doc ?? 0 },
  ];

  const formattedTotalPrice =
    new Intl.NumberFormat('vi-VN').format(Number(stats.totalPrice) || 0) + ' ₫';

  return (
    <section className="stats-grid stats-grid--five" aria-label="Thống kê tủ sách và tổng giá trị">
      {readingItems.map((item) => {
        const isActive = activeStatus === item.key;
        return (
          <button
            key={item.key}
            type="button"
            className={`stat-card ${isActive ? 'stat-card--active' : ''}`}
            onClick={() => onSelectStatus(item.key)}
            aria-pressed={isActive}
          >
            <span className="stat-label">{item.label}</span>
            <span className="stat-value tabular-nums">{item.value}</span>
          </button>
        );
      })}

      <div className="stat-card stat-card--money" aria-label="Tổng số tiền theo giá bìa">
        <span className="stat-label">Tổng số tiền</span>
        <span className="stat-value stat-value--money tabular-nums">{formattedTotalPrice}</span>
      </div>
    </section>
  );
}
