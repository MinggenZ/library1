import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Crop, RotateCcw, RotateCw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { exportCroppedCoverCanvas } from '../utils/bookHelpers.js';

const ASPECT_OPTIONS = [
  { id: '3:4', label: '3:4 (Bìa sách)', ratio: 3 / 4 },
  { id: '2:3', label: '2:3', ratio: 2 / 3 },
  { id: '1:1', label: '1:1 (Vuông)', ratio: 1 },
  { id: '4:3', label: '4:3 (Ngang)', ratio: 4 / 3 },
];

/**
 * Hộp thoại xoay 90° và cắt (crop) ảnh bìa sách trực quan bằng thao tác kéo và thu phóng.
 */
export default function CoverCropModal({ isOpen, sourceUrl, onCancel, onApply }) {
  const [aspectId, setAspectId] = useState('3:4');
  const [rotation, setRotation] = useState(0); // 0, 90, 180, 270
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [stageSize, setStageSize] = useState({ width: 320, height: 320 });
  const [loadError, setLoadError] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  const stageRef = useRef(null);
  const imgRef = useRef(null);
  const dragRef = useRef({ active: false, startX: 0, startY: 0, originX: 0, originY: 0 });

  const currentAspect = useMemo(
    () => ASPECT_OPTIONS.find((item) => item.id === aspectId) || ASPECT_OPTIONS[0],
    [aspectId]
  );

  // Đặt lại trạng thái mỗi khi mở với ảnh mới
  useEffect(() => {
    if (!isOpen) return;
    setAspectId('3:4');
    setRotation(0);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    setNaturalSize({ width: 0, height: 0 });
    setLoadError('');
    setIsExporting(false);
  }, [isOpen, sourceUrl]);

  // Đóng trình cắt ảnh khi nhấn Escape
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !isExporting) {
        onCancel();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isExporting, onCancel]);

  // Đo kích thước vùng hiển thị để khung cắt luôn vừa vặn trên cả điện thoại và máy tính
  useEffect(() => {
    if (!isOpen || !stageRef.current) return undefined;
    const updateSize = () => {
      if (!stageRef.current) return;
      setStageSize({
        width: stageRef.current.clientWidth || 320,
        height: stageRef.current.clientHeight || 320,
      });
    };
    updateSize();
    window.addEventListener('resize', updateSize);
    return () => window.removeEventListener('resize', updateSize);
  }, [isOpen]);

  // Tính kích thước khung cắt theo tỷ lệ đang chọn
  const cropBox = useMemo(() => {
    const maxW = Math.max(180, stageSize.width - 36);
    const maxH = Math.max(180, stageSize.height - 36);
    const ratio = currentAspect.ratio;

    let width = maxW;
    let height = width / ratio;
    if (height > maxH) {
      height = maxH;
      width = height * ratio;
    }
    return {
      width: Math.round(width),
      height: Math.round(height),
    };
  }, [stageSize, currentAspect.ratio]);

  // Kích thước ảnh sau khi xoay 90° và tỷ lệ phủ kín khung cắt
  const layoutMetrics = useMemo(() => {
    const { width: natW, height: natH } = naturalSize;
    if (!natW || !natH) {
      return { baseScale: 1, effectiveScale: 1, maxPanX: 0, maxPanY: 0 };
    }
    const normalizedRot = ((rotation % 360) + 360) % 360;
    const rotW = normalizedRot % 180 === 0 ? natW : natH;
    const rotH = normalizedRot % 180 === 0 ? natH : natW;

    const baseScale = Math.max(cropBox.width / rotW, cropBox.height / rotH);
    const effectiveScale = baseScale * zoom;
    const dispW = rotW * effectiveScale;
    const dispH = rotH * effectiveScale;

    return {
      baseScale,
      effectiveScale,
      maxPanX: Math.max(0, (dispW - cropBox.width) / 2),
      maxPanY: Math.max(0, (dispH - cropBox.height) / 2),
    };
  }, [naturalSize, rotation, zoom, cropBox]);

  const clampPan = useCallback(
    (nextX, nextY) => ({
      x: Math.max(-layoutMetrics.maxPanX, Math.min(layoutMetrics.maxPanX, nextX)),
      y: Math.max(-layoutMetrics.maxPanY, Math.min(layoutMetrics.maxPanY, nextY)),
    }),
    [layoutMetrics.maxPanX, layoutMetrics.maxPanY]
  );

  // Tự động giữ vị trí kéo nằm trong biên khi người dùng đổi zoom, xoay hoặc đổi tỷ lệ
  useEffect(() => {
    setPan((prev) => clampPan(prev.x, prev.y));
  }, [clampPan]);

  const handlePointerDown = (event) => {
    if (!naturalSize.width || loadError) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      active: true,
      startX: event.clientX,
      startY: event.clientY,
      originX: pan.x,
      originY: pan.y,
    };
  };

  const handlePointerMove = (event) => {
    if (!dragRef.current.active) return;
    const dx = event.clientX - dragRef.current.startX;
    const dy = event.clientY - dragRef.current.startY;
    setPan(clampPan(dragRef.current.originX + dx, dragRef.current.originY + dy));
  };

  const handlePointerUp = (event) => {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // Bỏ qua nếu pointer capture đã được giải phóng
    }
  };

  const handleWheel = (event) => {
    if (!naturalSize.width || loadError) return;
    event.preventDefault();
    const delta = event.deltaY < 0 ? 0.12 : -0.12;
    setZoom((prev) => Math.max(1, Math.min(3.5, Number((prev + delta).toFixed(2)))));
  };

  const handleRotate = (deltaDeg) => {
    setRotation((prev) => (((prev + deltaDeg) % 360) + 360) % 360);
  };

  const handleReset = () => {
    setRotation(0);
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleConfirm = () => {
    if (!imgRef.current || !naturalSize.width || isExporting) return;
    setIsExporting(true);
    setLoadError('');

    try {
      const croppedDataUrl = exportCroppedCoverCanvas(imgRef.current, {
        boxWidth: cropBox.width,
        boxHeight: cropBox.height,
        rotation,
        zoom,
        panX: pan.x,
        panY: pan.y,
        aspectRatio: currentAspect.ratio,
      });
      onApply(croppedDataUrl);
    } catch (err) {
      const isSecurityErr =
        err instanceof Error &&
        (err.name === 'SecurityError' ||
          err.message.toLowerCase().includes('tainted') ||
          err.message.toLowerCase().includes('cross-origin'));

      setLoadError(
        isSecurityErr
          ? 'Ảnh từ đường dẫn web bên ngoài bị chặn chỉnh sửa do chính sách bảo mật (CORS). Hãy tải ảnh về máy rồi chọn lên để xoay và cắt.'
          : err instanceof Error
          ? err.message
          : 'Không thể cắt ảnh lúc này. Vui lòng thử lại.'
      );
      setIsExporting(false);
    }
  };

  if (!isOpen || !sourceUrl) return null;

  const isExternalHttp =
    sourceUrl.startsWith('http://') || sourceUrl.startsWith('https://');

  return (
    <div
      className="modal-backdrop modal-backdrop--nested"
      role="dialog"
      aria-modal="true"
      aria-labelledby="crop-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isExporting) onCancel();
      }}
    >
      <div className="modal-panel cover-crop-panel">
        <div className="modal-header">
          <div className="random-modal-heading">
            <span className="random-modal-icon" aria-hidden="true">
              <Crop size={18} />
            </span>
            <h2 id="crop-modal-title" className="modal-title">
              Xoay và cắt ảnh bìa
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onCancel}
            disabled={isExporting}
            aria-label="Đóng trình cắt ảnh"
          >
            <X size={19} />
          </button>
        </div>

        <div className="modal-body cover-crop-body">
          {/* Thanh chọn tỷ lệ khung cắt */}
          <div className="crop-aspect-row">
            <span className="crop-control-label">Tỷ lệ khung:</span>
            <div className="status-tabs" role="group" aria-label="Tỷ lệ khung cắt ảnh">
              {ASPECT_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`status-tab ${aspectId === option.id ? 'status-tab--active' : ''}`}
                  onClick={() => setAspectId(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          {/* Vùng kéo thả căn ảnh bên trong khung cắt */}
          <div
            ref={stageRef}
            className="crop-stage"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleWheel}
          >
            {loadError ? (
              <div className="crop-error-box" role="alert">
                <p>{loadError}</p>
              </div>
            ) : (
              <>
                <img
                  ref={imgRef}
                  src={sourceUrl}
                  alt="Xem trước ảnh bìa cần cắt"
                  className="crop-stage-img"
                  crossOrigin={isExternalHttp ? 'anonymous' : undefined}
                  draggable={false}
                  onLoad={(e) => {
                    const el = e.currentTarget;
                    setNaturalSize({
                      width: el.naturalWidth || 0,
                      height: el.naturalHeight || 0,
                    });
                    setLoadError('');
                  }}
                  onError={() => {
                    setLoadError(
                      isExternalHttp
                        ? 'Không thể tải ảnh từ đường dẫn ngoài để cắt (do trang nguồn chặn CORS). Bạn có thể tải ảnh về máy rồi chọn lên.'
                        : 'Không thể đọc tệp ảnh này. Vui lòng chọn ảnh khác.'
                    );
                  }}
                  style={{
                    width: naturalSize.width ? `${naturalSize.width}px` : 'auto',
                    height: naturalSize.height ? `${naturalSize.height}px` : 'auto',
                    opacity: naturalSize.width ? 1 : 0,
                    transform: `translate(-50%, -50%) translate3d(${pan.x}px, ${pan.y}px, 0) rotate(${rotation}deg) scale(${layoutMetrics.effectiveScale})`,
                  }}
                />

                <div
                  className="crop-box"
                  style={{
                    width: `${cropBox.width}px`,
                    height: `${cropBox.height}px`,
                  }}
                  aria-hidden="true"
                >
                  <span className="crop-grid-v crop-grid-v--1" />
                  <span className="crop-grid-v crop-grid-v--2" />
                  <span className="crop-grid-h crop-grid-h--1" />
                  <span className="crop-grid-h crop-grid-h--2" />
                </div>
              </>
            )}
          </div>

          <p className="crop-tip">
            Kéo ảnh để căn chỉnh vùng hiển thị. Dùng nút xoay hoặc thanh thu phóng bên dưới.
          </p>

          {/* Cụm điều khiển xoay và thu phóng */}
          <div className="crop-controls">
            <div className="crop-rotate-actions">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleRotate(-90)}
                disabled={!naturalSize.width || Boolean(loadError)}
              >
                <RotateCcw size={15} aria-hidden="true" />
                <span>Xoay trái 90°</span>
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleRotate(90)}
                disabled={!naturalSize.width || Boolean(loadError)}
              >
                <RotateCw size={15} aria-hidden="true" />
                <span>Xoay phải 90°</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={handleReset}
                disabled={!naturalSize.width || Boolean(loadError)}
              >
                Đặt lại
              </button>
            </div>

            <div className="crop-zoom-row">
              <ZoomOut size={16} className="crop-zoom-icon" aria-hidden="true" />
              <input
                type="range"
                min="1"
                max="3.5"
                step="0.05"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
                disabled={!naturalSize.width || Boolean(loadError)}
                className="crop-zoom-slider"
                aria-label="Mức thu phóng ảnh"
              />
              <ZoomIn size={16} className="crop-zoom-icon" aria-hidden="true" />
              <span className="crop-zoom-value tabular-nums">{zoom.toFixed(1)}×</span>
            </div>
          </div>
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={isExporting}
          >
            Hủy
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleConfirm}
            disabled={!naturalSize.width || Boolean(loadError) || isExporting}
          >
            <Check size={16} aria-hidden="true" />
            <span>{isExporting ? 'Đang cắt ảnh...' : 'Áp dụng ảnh'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
