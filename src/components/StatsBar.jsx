/**
 * Dải thống kê 4 chỉ số đọc sách cơ bản ở đầu trang.
 * Nhấn vào từng ô để lọc nhanh theo trạng thái đọc tương ứng.
 */
export default function StatsBar({ stats, activeStatus, onSelectStatus }) {
  const items = [
    { key: 'all', label: 'Tổng số sách', value: stats.total ?? 0 },
    { key: 'da_doc', label: 'Đã đọc', value: stats.da_doc ?? 0 },
    { key: 'dang_doc', label: 'Đang đọc', value: stats.dang_doc ?? 0 },
    { key: 'chua_doc', label: 'Chưa đọc', value: stats.chua_doc ?? 0 },
  ];

  return (
    <section className="stats-grid" aria-label="Thống kê tình trạng đọc sách">
      {items.map((item) => {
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
    </section>
  );
}
