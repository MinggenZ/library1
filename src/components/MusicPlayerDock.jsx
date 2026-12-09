import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AudioLines,
  ChevronDown,
  ChevronUp,
  Headphones,
  Link2,
  ListMusic,
  Music,
  Pause,
  Play,
  Repeat,
  Repeat1,
  SkipBack,
  SkipForward,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  clearFirestoreMusicTracks,
  createFirestoreMusicTrack,
  deleteFirestoreMusicTrack,
  migrateLegacyMusicLinks,
  subscribeMusicTracks,
} from '../api/firestoreMusic.js';
import {
  PROVIDER_LABELS,
  clearAllUploadedAudioBlobs,
  deleteUploadedAudioBlob,
  formatAudioTime,
  getUploadedAudioBlob,
  loadActiveTrackId,
  loadLocalFileTracks,
  loadSavedPlaylist,
  parseMusicLink,
  saveActiveTrackId,
  savePlaylistMetadata,
  saveUploadedAudioBlob,
  stripFileExtension,
} from '../utils/musicPlayerUtils.js';

/**
 * Khu vực Góc nghe nhạc hiển thị trực tiếp trên trang thư viện.
 * - Link nhạc (YouTube, Spotify, SoundCloud, link .mp3) được lưu trên Firestore để tự đồng bộ giữa máy tính và điện thoại.
 * - Tệp nhạc tải lên từ thiết bị được lưu cục bộ trong IndexedDB để phát nhanh và không tốn dung lượng đám mây.
 */
export default function MusicPlayerDock({ user, onNotify }) {
  const [cloudTracks, setCloudTracks] = useState([]);
  const [localFileTracks, setLocalFileTracks] = useState(() => loadLocalFileTracks());
  const [activeTrackId, setActiveTrackId] = useState(() => loadActiveTrackId());
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Tab thêm nhạc mặc định chọn 'link' để người dùng dễ đồng bộ giữa máy tính và điện thoại
  const [addMode, setAddMode] = useState('link');
  const [linkInput, setLinkInput] = useState('');
  const [titleInput, setTitleInput] = useState('');
  const [inputError, setInputError] = useState('');
  const [isSavingLink, setIsSavingLink] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isImporting, setIsImporting] = useState(false);

  // Trạng thái phát trình nghe Audio HTML5
  const [audioSrc, setAudioSrc] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [repeatMode, setRepeatMode] = useState('all'); // 'none' | 'all' | 'one'
  const [audioError, setAudioError] = useState('');

  const audioRef = useRef(null);
  const fileInputRef = useRef(null);
  const objectUrlRef = useRef('');
  const pendingAutoPlayRef = useRef(false);
  const pendingSelectNewRef = useRef(false);

  const tracks = useMemo(
    () => [...cloudTracks, ...localFileTracks],
    [cloudTracks, localFileTracks]
  );

  const activeTrack = useMemo(
    () => tracks.find((item) => item.id === activeTrackId) || null,
    [tracks, activeTrackId]
  );

  // Đồng bộ link nhạc từ Firestore theo tài khoản Google của người dùng
  useEffect(() => {
    const userId = user?.uid;
    if (!userId) {
      setCloudTracks([]);
      return undefined;
    }

    let cancelled = false;
    let unsubscribe = () => {};

    const startMusicSync = async () => {
      const legacy = loadSavedPlaylist();
      const migrated = await migrateLegacyMusicLinks(userId, legacy);
      if (migrated) {
        savePlaylistMetadata(legacy.filter((item) => item && item.provider === 'file'));
        setLocalFileTracks(loadLocalFileTracks());
      }
      if (cancelled) return;

      unsubscribe = subscribeMusicTracks(
        userId,
        (syncedList) => {
          if (cancelled) return;
          setCloudTracks(syncedList);
          if (pendingSelectNewRef.current && syncedList.length > 0) {
            pendingSelectNewRef.current = false;
            const latest = syncedList[syncedList.length - 1];
            pendingAutoPlayRef.current = true;
            setActiveTrackId(latest.id);
          }
        },
        () => {}
      );
    };

    startMusicSync();

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [user?.uid]);

  // Lưu danh sách tệp cục bộ vào localStorage
  useEffect(() => {
    savePlaylistMetadata(localFileTracks);
  }, [localFileTracks]);

  useEffect(() => {
    saveActiveTrackId(activeTrackId);
  }, [activeTrackId]);

  // Nạp nguồn audio (IndexedDB Blob hoặc URL) khi activeTrack thay đổi
  useEffect(() => {
    let cancelled = false;

    const cleanupObjectUrl = () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = '';
      }
    };

    setAudioError('');
    setCurrentTime(0);
    setDuration(0);

    if (!activeTrack || activeTrack.kind !== 'audio') {
      cleanupObjectUrl();
      setAudioSrc('');
      if (activeTrack?.kind !== 'audio') {
        setIsPlaying(false);
      }
      return undefined;
    }

    const loadSource = async () => {
      if (activeTrack.provider === 'file') {
        try {
          const blob = await getUploadedAudioBlob(activeTrack.id);
          if (cancelled) return;
          if (!blob) {
            setAudioSrc('');
            setAudioError(
              'Tệp nhạc này được lưu trên thiết bị khác hoặc đã bị trình duyệt xóa.'
            );
            return;
          }
          cleanupObjectUrl();
          const url = URL.createObjectURL(blob);
          objectUrlRef.current = url;
          setAudioSrc(url);
        } catch {
          if (!cancelled) {
            setAudioError('Không thể đọc tệp nhạc từ bộ nhớ trình duyệt.');
          }
        }
      } else {
        cleanupObjectUrl();
        setAudioSrc(activeTrack.audioUrl || '');
      }
    };

    loadSource();

    return () => {
      cancelled = true;
    };
  }, [activeTrack]);

  // Dọn ObjectURL khi unmount
  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = '';
      }
    };
  }, []);

  // Đồng bộ âm lượng
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = isMuted ? 0 : volume;
    el.muted = isMuted;
  }, [volume, isMuted]);

  // Tự động phát khi audioSrc sẵn sàng nếu người dùng vừa chọn/thêm bài
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !audioSrc) return;
    if (pendingAutoPlayRef.current) {
      pendingAutoPlayRef.current = false;
      el.play().catch(() => {
        setIsPlaying(false);
      });
    }
  }, [audioSrc]);

  // Cập nhật MediaSession
  useEffect(() => {
    if (!('mediaSession' in navigator) || !activeTrack) return;
    try {
      navigator.mediaSession.metadata = new window.MediaMetadata({
        title: activeTrack.title,
        artist: PROVIDER_LABELS[activeTrack.provider] || 'Thư viện sách cá nhân',
        album: 'Nhạc đọc sách',
      });
    } catch {
      // Bỏ qua nếu trình duyệt không hỗ trợ
    }
  }, [activeTrack]);

  const selectTrack = useCallback((track, autoPlay = true) => {
    setAudioError('');
    pendingAutoPlayRef.current = autoPlay;
    setActiveTrackId(track.id);
    if (track.kind === 'embed') {
      setIsPlaying(false);
    }
  }, []);

  const handleNextTrack = useCallback(
    (autoPlay = true) => {
      if (tracks.length === 0) return;
      const idx = tracks.findIndex((t) => t.id === activeTrackId);
      const nextIdx = idx >= 0 ? (idx + 1) % tracks.length : 0;
      selectTrack(tracks[nextIdx], autoPlay);
    },
    [tracks, activeTrackId, selectTrack]
  );

  const handlePrevTrack = useCallback(
    (autoPlay = true) => {
      if (tracks.length === 0) return;
      const el = audioRef.current;
      if (el && el.currentTime > 4) {
        el.currentTime = 0;
        return;
      }
      const idx = tracks.findIndex((t) => t.id === activeTrackId);
      const prevIdx = idx > 0 ? idx - 1 : tracks.length - 1;
      selectTrack(tracks[prevIdx], autoPlay);
    },
    [tracks, activeTrackId, selectTrack]
  );

  const togglePlayPause = () => {
    const el = audioRef.current;
    if (!el || !audioSrc) return;
    if (el.paused) {
      el.play().catch(() => {
        setAudioError('Trình duyệt chặn tự phát hoặc đường dẫn âm thanh không khả dụng.');
      });
    } else {
      el.pause();
    }
  };

  const handleAudioEnded = () => {
    const el = audioRef.current;
    if (!el) return;
    if (repeatMode === 'one') {
      el.currentTime = 0;
      el.play().catch(() => {});
      return;
    }

    const idx = tracks.findIndex((t) => t.id === activeTrackId);
    if (idx >= 0 && idx < tracks.length - 1) {
      selectTrack(tracks[idx + 1], true);
      return;
    }

    if (repeatMode === 'all' && tracks.length > 0) {
      selectTrack(tracks[0], true);
      return;
    }

    setIsPlaying(false);
  };

  const handleCycleRepeat = () => {
    setRepeatMode((prev) => {
      if (prev === 'all') return 'one';
      if (prev === 'one') return 'none';
      return 'all';
    });
  };

  // Xử lý tải lên tệp nhạc cục bộ trên thiết bị hiện tại
  const handleAudioFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (files.length === 0) return;
    setInputError('');

    const validFiles = files.filter((file) => {
      const nameLower = (file.name || '').toLowerCase();
      return (
        (file.type && file.type.startsWith('audio/')) ||
        /\.(mp3|wav|m4a|aac|ogg|flac|opus|webm)$/i.test(nameLower)
      );
    });

    if (validFiles.length === 0) {
      setInputError('Vui lòng chọn tệp âm thanh hợp lệ (.mp3, .m4a, .wav, .ogg, .flac).');
      return;
    }

    setIsImporting(true);
    try {
      const addedTracks = [];
      for (const file of validFiles) {
        const trackId = `trk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        await saveUploadedAudioBlob(trackId, file);
        addedTracks.push({
          id: trackId,
          kind: 'audio',
          provider: 'file',
          title: stripFileExtension(file.name) || 'Bản nhạc tải lên',
          fileName: file.name,
          isSynced: false,
          createdAt: new Date().toISOString(),
        });
      }

      setLocalFileTracks((prev) => [...prev, ...addedTracks]);
      selectTrack(addedTracks[0], true);
      if (onNotify) {
        onNotify(
          addedTracks.length > 1
            ? `Đã thêm ${addedTracks.length} tệp nhạc trên thiết bị này.`
            : `Đã thêm bài "${addedTracks[0].title}" trên thiết bị này.`
        );
      }
    } catch (err) {
      setInputError(
        err instanceof Error ? err.message : 'Không thể lưu tệp nhạc lên trình duyệt.'
      );
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Xử lý dán link nhạc -> lưu lên Firestore để đồng bộ giữa máy tính & điện thoại
  const handleAddLink = async (event) => {
    event.preventDefault();
    setInputError('');

    let parsed;
    try {
      parsed = parseMusicLink(linkInput, titleInput);
    } catch (err) {
      setInputError(err instanceof Error ? err.message : 'Không thể thêm đường dẫn nhạc này.');
      return;
    }

    if (!user?.uid) {
      setInputError('Vui lòng đăng nhập tài khoản Google để lưu và đồng bộ nhạc.');
      return;
    }

    setIsSavingLink(true);
    try {
      pendingSelectNewRef.current = true;
      const newId = await createFirestoreMusicTrack(user.uid, parsed);
      setLinkInput('');
      setTitleInput('');
      if (newId) {
        pendingAutoPlayRef.current = true;
        setActiveTrackId(newId);
      }
      if (onNotify) {
        onNotify(`Đã lưu "${parsed.title}" và đồng bộ với tài khoản của bạn.`);
      }
    } catch (error) {
      pendingSelectNewRef.current = false;
      const msg = error?.message?.includes('Quota exceeded')
        ? 'Đã chạm hạn mức ghi miễn phí trong ngày của Firestore.'
        : 'Không thể lưu link nhạc lên đám mây. Vui lòng thử lại.';
      setInputError(msg);
    } finally {
      setIsSavingLink(false);
    }
  };

  const handleRemoveTrack = async (track) => {
    const remaining = tracks.filter((item) => item.id !== track.id);

    if (track.provider === 'file') {
      await deleteUploadedAudioBlob(track.id);
      setLocalFileTracks((prev) => prev.filter((item) => item.id !== track.id));
    } else if (user?.uid) {
      try {
        await deleteFirestoreMusicTrack(user.uid, track.id);
      } catch {
        if (onNotify) onNotify('Không thể xóa bài nhạc này lúc này.', 'error');
        return;
      }
    }

    if (activeTrackId === track.id) {
      if (remaining.length > 0) {
        selectTrack(remaining[0], false);
      } else {
        setActiveTrackId('');
        setIsPlaying(false);
        setAudioSrc('');
      }
    }
  };

  const handleClearAllTracks = async () => {
    try {
      if (user?.uid && cloudTracks.length > 0) {
        await clearFirestoreMusicTracks(
          user.uid,
          cloudTracks.map((t) => t.id)
        );
      }
      await clearAllUploadedAudioBlobs();
      setLocalFileTracks([]);
      setActiveTrackId('');
      setIsPlaying(false);
      setAudioSrc('');
      if (onNotify) onNotify('Đã xóa toàn bộ danh sách nhạc.');
    } catch {
      if (onNotify) onNotify('Không thể xóa hết danh sách nhạc lúc này.', 'error');
    }
  };

  const isEmbedActive = Boolean(activeTrack && activeTrack.kind === 'embed');

  return (
    <section
      className={`music-section-card ${isCollapsed ? 'music-section-card--collapsed' : ''}`}
      aria-label="Góc nghe nhạc trực tiếp"
    >
      {/* Phần tử audio luôn tồn tại để nhạc không bị ngắt khi thu gọn hoặc thao tác trên trang */}
      <audio
        ref={audioRef}
        src={audioSrc || undefined}
        preload="metadata"
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          setDuration(Number.isFinite(d) ? d : 0);
        }}
        onEnded={handleAudioEnded}
        onError={() => {
          if (audioSrc) {
            setIsPlaying(false);
            setAudioError(
              'Không thể phát trực tiếp từ đường dẫn này (do định dạng hoặc nguồn chặn phát nhúng).'
            );
          }
        }}
      />

      {/* Thanh tiêu đề của khối Góc nghe nhạc */}
      <div className="music-section-header">
        <div className="music-section-heading">
          <span
            className={`music-dock-icon ${isPlaying || isEmbedActive ? 'music-dock-icon--live' : ''}`}
            aria-hidden="true"
          >
            {isPlaying ? <AudioLines size={17} /> : <Headphones size={17} />}
          </span>
          <div className="music-section-title-group">
            <h2 className="music-section-title">Góc nghe nhạc</h2>
            <p className="music-section-sub">
              {activeTrack
                ? `Đang chọn: ${activeTrack.title} · ${PROVIDER_LABELS[activeTrack.provider] || 'Nhạc'}`
                : 'Dán link YouTube, Spotify, SoundCloud (đồng bộ PC & điện thoại) hoặc tải file nhạc từ máy'}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => setIsCollapsed((prev) => !prev)}
          aria-expanded={!isCollapsed}
        >
          {isCollapsed ? (
            <>
              <ChevronDown size={15} aria-hidden="true" />
              <span>Mở trình phát</span>
            </>
          ) : (
            <>
              <ChevronUp size={15} aria-hidden="true" />
              <span>Thu gọn</span>
            </>
          )}
        </button>
      </div>

      {/* Nội dung trình phát và danh sách nhạc */}
      {(activeTrack || !isCollapsed) && (
        <div
          className={`music-section-grid ${
            isCollapsed ? 'music-section-grid--collapsed' : ''
          }`}
        >
          {/* Cột trái: Khung đang phát (luôn giữ iframe ở cùng vị trí DOM để không bị ngắt nhạc khi thu gọn) + Bộ thêm nhạc */}
          <div className="music-player-column">
            {activeTrack ? (
              <div
                className={`music-now-playing ${
                  isCollapsed ? 'music-now-playing--inline-mini' : ''
                }`}
              >
                {isEmbedActive ? (
                  <div
                    className={`music-embed-shell ${
                      isCollapsed ? 'music-embed-shell--mini' : ''
                    }`}
                  >
                    <iframe
                      key={activeTrack.id}
                      src={activeTrack.embedUrl}
                      title={activeTrack.title}
                      className={`music-embed-iframe music-embed-iframe--${activeTrack.provider}`}
                      allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                      referrerPolicy="strict-origin-when-cross-origin"
                    />
                    {isCollapsed && (
                      <div className="music-mini-meta">
                        <span className="music-mini-title" title={activeTrack.title}>
                          {activeTrack.title}
                        </span>
                        <span className="music-mini-sub">
                          {PROVIDER_LABELS[activeTrack.provider] || 'Nhạc trực tuyến'}
                        </span>
                      </div>
                    )}
                  </div>
                ) : !isCollapsed ? (
                  <div className="music-audio-player">
                    <div className="music-audio-top">
                      <div className="music-audio-disc" aria-hidden="true">
                        <Music size={18} />
                      </div>
                      <div className="music-audio-meta">
                        <div className="music-audio-title" title={activeTrack.title}>
                          {activeTrack.title}
                        </div>
                        <div className="music-audio-provider">
                          {PROVIDER_LABELS[activeTrack.provider] || 'Âm thanh'}
                          {' · '}
                          {activeTrack.provider === 'file'
                            ? 'Chỉ trên thiết bị này'
                            : 'Đồng bộ tài khoản'}
                        </div>
                      </div>
                    </div>

                    {audioError && <div className="music-inline-error">{audioError}</div>}

                    <div className="music-seek-row">
                      <span className="music-time tabular-nums">
                        {formatAudioTime(currentTime)}
                      </span>
                      <input
                        type="range"
                        min="0"
                        max={duration > 0 ? duration : 100}
                        step="0.5"
                        value={duration > 0 ? Math.min(currentTime, duration) : 0}
                        disabled={!duration}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (audioRef.current) {
                            audioRef.current.currentTime = val;
                          }
                          setCurrentTime(val);
                        }}
                        className="music-range-slider"
                        aria-label="Tua thời gian phát nhạc"
                      />
                      <span className="music-time tabular-nums">
                        {formatAudioTime(duration)}
                      </span>
                    </div>

                    <div className="music-controls-row">
                      <div className="music-transport-group">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => handlePrevTrack(true)}
                          disabled={tracks.length === 0}
                          aria-label="Bài trước"
                          title="Bài trước"
                        >
                          <SkipBack size={17} />
                        </button>

                        <button
                          type="button"
                          className="music-play-btn"
                          onClick={togglePlayPause}
                          disabled={!audioSrc}
                          aria-label={isPlaying ? 'Tạm dừng' : 'Phát nhạc'}
                          title={isPlaying ? 'Tạm dừng' : 'Phát nhạc'}
                        >
                          {isPlaying ? <Pause size={18} /> : <Play size={18} />}
                        </button>

                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => handleNextTrack(true)}
                          disabled={tracks.length === 0}
                          aria-label="Bài tiếp theo"
                          title="Bài tiếp theo"
                        >
                          <SkipForward size={17} />
                        </button>

                        <button
                          type="button"
                          className={`icon-btn ${repeatMode !== 'none' ? 'icon-btn--accent' : ''}`}
                          onClick={handleCycleRepeat}
                          aria-label="Chế độ lặp lại"
                          title={
                            repeatMode === 'one'
                              ? 'Đang lặp lại 1 bài'
                              : repeatMode === 'all'
                                ? 'Đang lặp lại cả danh sách'
                                : 'Không lặp lại'
                          }
                        >
                          {repeatMode === 'one' ? <Repeat1 size={16} /> : <Repeat size={16} />}
                        </button>
                      </div>

                      <div className="music-volume-group">
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => setIsMuted((prev) => !prev)}
                          aria-label={isMuted ? 'Bật tiếng' : 'Tắt tiếng'}
                          title={isMuted ? 'Bật tiếng' : 'Tắt tiếng'}
                        >
                          {isMuted || volume === 0 ? <VolumeX size={16} /> : <Volume2 size={16} />}
                        </button>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={isMuted ? 0 : volume}
                          onChange={(e) => {
                            const v = Number(e.target.value);
                            setVolume(v);
                            if (v > 0 && isMuted) setIsMuted(false);
                          }}
                          className="music-volume-slider"
                          aria-label="Âm lượng"
                        />
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="music-mini-audio-row">
                    <button
                      type="button"
                      className="music-play-btn music-play-btn--sm"
                      onClick={togglePlayPause}
                      disabled={!audioSrc}
                      aria-label={isPlaying ? 'Tạm dừng' : 'Phát nhạc'}
                    >
                      {isPlaying ? <Pause size={15} /> : <Play size={15} />}
                    </button>

                    <div className="music-mini-meta">
                      <span className="music-mini-title" title={activeTrack.title}>
                        {activeTrack.title}
                      </span>
                      <span className="music-mini-sub tabular-nums">
                        {formatAudioTime(currentTime)}
                        {duration > 0 ? ` / ${formatAudioTime(duration)}` : ''}
                      </span>
                    </div>

                    {tracks.length > 1 && (
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => handleNextTrack(true)}
                        aria-label="Bài tiếp theo"
                        title="Bài tiếp theo"
                      >
                        <SkipForward size={15} />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ) : (
              !isCollapsed && (
                <div className="music-empty-player">
                  <Music size={20} aria-hidden="true" />
                  <span>
                    Chưa phát bài nào. Hãy dán link nhạc hoặc chọn bài trong danh sách bên cạnh.
                  </span>
                </div>
              )
            )}

            {!isCollapsed && (
              <div className="music-add-panel">
                <div className="music-source-tabs" role="tablist" aria-label="Nguồn thêm nhạc">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={addMode === 'link'}
                    className={`music-source-tab ${
                      addMode === 'link' ? 'music-source-tab--active' : ''
                    }`}
                    onClick={() => {
                      setAddMode('link');
                      setInputError('');
                    }}
                  >
                    <Link2 size={14} aria-hidden="true" />
                    <span>Dán link nhạc</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={addMode === 'upload'}
                    className={`music-source-tab ${
                      addMode === 'upload' ? 'music-source-tab--active' : ''
                    }`}
                    onClick={() => {
                      setAddMode('upload');
                      setInputError('');
                    }}
                  >
                    <Upload size={14} aria-hidden="true" />
                    <span>Tải file từ máy</span>
                  </button>
                </div>

                {addMode === 'link' ? (
                  <form className="music-link-form" onSubmit={handleAddLink} noValidate>
                    <input
                      type="url"
                      className={`form-input ${inputError ? 'form-input--error' : ''}`}
                      placeholder="Dán link YouTube, Spotify, SoundCloud hoặc link .mp3..."
                      value={linkInput}
                      onChange={(e) => {
                        setLinkInput(e.target.value);
                        if (inputError) setInputError('');
                      }}
                      aria-label="Đường dẫn nhạc"
                    />
                    <div className="music-link-row">
                      <input
                        type="text"
                        className="form-input"
                        placeholder="Tên bài / playlist (tùy chọn)"
                        value={titleInput}
                        onChange={(e) => setTitleInput(e.target.value)}
                        maxLength={120}
                        aria-label="Tên bài hát"
                      />
                      <button
                        type="submit"
                        className="btn btn-primary btn-sm"
                        disabled={isSavingLink}
                      >
                        {isSavingLink ? 'Đang lưu...' : 'Thêm & Phát'}
                      </button>
                    </div>
                    <p className="music-upload-hint">
                      Link nhạc được lưu theo tài khoản Google và tự đồng bộ giữa máy tính với điện
                      thoại.
                    </p>
                  </form>
                ) : (
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac,.flac"
                      multiple
                      className="sr-only-input"
                      onChange={(e) => handleAudioFiles(e.target.files)}
                      aria-label="Chọn tệp nhạc từ thiết bị"
                    />
                    <button
                      type="button"
                      className={`music-upload-zone ${isDragging ? 'cover-dropzone--active' : ''}`}
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isImporting}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragging(false);
                        handleAudioFiles(e.dataTransfer?.files);
                      }}
                    >
                      <Upload size={18} aria-hidden="true" />
                      <span className="music-upload-text">
                        {isImporting
                          ? 'Đang lưu tệp nhạc...'
                          : 'Chọn hoặc kéo thả file nhạc (.mp3, .m4a, .wav...)'}
                      </span>
                      <span className="music-upload-hint">
                        File tải từ máy chỉ lưu trên trình duyệt thiết bị này. Dùng tab Dán link
                        nhạc nếu muốn nghe chung trên cả máy tính và điện thoại.
                      </span>
                    </button>
                  </div>
                )}

                {inputError && <div className="form-error">{inputError}</div>}
              </div>
            )}
          </div>

          {/* Cột phải: Danh sách phát */}
          {!isCollapsed && (
            <div className="music-playlist-column">
              <div className="music-playlist-header">
                <div className="music-playlist-heading">
                  <ListMusic size={15} aria-hidden="true" />
                  <span className="tabular-nums">Danh sách phát ({tracks.length})</span>
                </div>
                {tracks.length > 0 && (
                  <button
                    type="button"
                    className="reset-filter-link"
                    onClick={handleClearAllTracks}
                  >
                    Xóa tất cả
                  </button>
                )}
              </div>

              {tracks.length === 0 ? (
                <div className="music-playlist-empty">
                  Chưa có bài nhạc nào. Hãy dán link YouTube / Spotify / SoundCloud để tự đồng bộ
                  trên mọi thiết bị, hoặc tải tệp nhạc có sẵn từ máy.
                </div>
              ) : (
                <div className="music-playlist-list music-playlist-list--inline" role="list">
                  {tracks.map((track) => {
                    const isCurrent = track.id === activeTrackId;
                    const scopeLabel =
                      track.provider === 'file' ? 'Chỉ thiết bị này' : 'Đồng bộ tài khoản';
                    return (
                      <div
                        key={track.id}
                        role="listitem"
                        className={`music-track-row ${
                          isCurrent ? 'music-track-row--active' : ''
                        }`}
                      >
                        <button
                          type="button"
                          className="music-track-select"
                          onClick={() => selectTrack(track, true)}
                        >
                          <span className="music-track-badge" aria-hidden="true">
                            {isCurrent && (isPlaying || track.kind === 'embed') ? (
                              <Pause size={13} />
                            ) : (
                              <Play size={13} />
                            )}
                          </span>
                          <span className="music-track-info">
                            <span className="music-track-name">{track.title}</span>
                            <span className="music-track-provider">
                              {PROVIDER_LABELS[track.provider] || 'Nhạc'} · {scopeLabel}
                            </span>
                          </span>
                        </button>

                        <button
                          type="button"
                          className="icon-btn icon-btn--danger"
                          onClick={() => handleRemoveTrack(track)}
                          aria-label={`Xóa ${track.title}`}
                          title="Xóa bài hát"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
