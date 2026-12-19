import { useEffect, useRef, useState } from 'react';
import {
  Check,
  CloudUpload,
  ExternalLink,
  Eye,
  EyeOff,
  ImagePlus,
  LogOut,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  Album,
  DataSourceMode,
  PhotoCategory,
  PhotoItem,
  SiteSettings,
  VideoItem,
} from './archiveTypes';
import {
  formatFileSize,
  generateId,
  getAlbumPhotoCounts,
  getPhotosByCategory,
  isValidImageFile,
  validateAlbumName,
  validateOriginalFileSize,
} from './archive';
import { DEFAULT_SITE_SETTINGS, parseMusicEmbed, parseVideoEmbed } from './siteContent';
import { ArchiveImage } from './ArchiveImage';
import { SittingBunny, TulipDuo } from './BunnyDecor';
import { ConfirmDialog } from './ConfirmDialog';

interface AdminDashboardViewProps {
  adminEmail: string;
  albums: Album[];
  videos: VideoItem[];
  siteSettings: SiteSettings;
  dataMode: DataSourceMode;
  cloudNotice: string | null;
  hasLocalArchiveToMigrate: boolean;
  onSaveSiteSettings: (next: SiteSettings) => { ok: boolean; error?: string };
  onSaveVideos: (next: VideoItem[]) => { ok: boolean; error?: string };
  onCreateAlbum: (name: string) => Promise<string>;
  onRenameAlbum: (albumId: string, newName: string) => Promise<void>;
  onTogglePublishAlbum: (albumId: string, published: boolean) => Promise<void>;
  onUpdateCoverFile: (albumId: string, file: File) => Promise<void>;
  onSetCoverFromPhoto: (albumId: string, photo: PhotoItem) => Promise<void>;
  onDeleteAlbum: (album: Album) => Promise<void>;
  onUploadPhotos: (
    album: Album,
    category: PhotoCategory,
    files: File[],
    onProgress: (message: string) => void
  ) => Promise<number>;
  onDeletePhoto: (albumId: string, photo: PhotoItem) => Promise<void>;
  onMigrateLocalArchive: (onProgress: (message: string) => void) => Promise<string>;
  onViewAlbumPublic: (albumId: string) => void;
  onBackHome: () => void;
  onSignOut: () => Promise<void>;
}

type AdminTab = 'albums' | 'home' | 'videos';

type PendingDelete =
  | { type: 'album'; album: Album }
  | { type: 'photo'; albumId: string; photo: PhotoItem }
  | { type: 'video'; video: VideoItem }
  | null;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

export function AdminDashboardView({
  adminEmail,
  albums,
  videos,
  siteSettings,
  dataMode,
  cloudNotice,
  hasLocalArchiveToMigrate,
  onSaveSiteSettings,
  onSaveVideos,
  onCreateAlbum,
  onRenameAlbum,
  onTogglePublishAlbum,
  onUpdateCoverFile,
  onSetCoverFromPhoto,
  onDeleteAlbum,
  onUploadPhotos,
  onDeletePhoto,
  onMigrateLocalArchive,
  onViewAlbumPublic,
  onBackHome,
  onSignOut,
}: AdminDashboardViewProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('home');

  const [draftSettings, setDraftSettings] = useState<SiteSettings>(siteSettings);
  const photosCoverInputRef = useRef<HTMLInputElement | null>(null);
  const videosCoverInputRef = useRef<HTMLInputElement | null>(null);

  const [newVideoTitle, setNewVideoTitle] = useState('');
  const [newVideoUrl, setNewVideoUrl] = useState('');
  const [newVideoThumbUrl, setNewVideoThumbUrl] = useState('');
  const videoThumbInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedAlbumId, setSelectedAlbumId] = useState<string>(albums[0]?.id ?? '');
  const [newAlbumName, setNewAlbumName] = useState('');
  const [newAlbumError, setNewAlbumError] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [renameError, setRenameError] = useState<string | null>(null);
  const [renameSaved, setRenameSaved] = useState(false);
  const [uploadCategory, setUploadCategory] = useState<PhotoCategory>('DIGICAM');
  const [galleryTab, setGalleryTab] = useState<PhotoCategory>('DIGICAM');
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);

  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const photosInputRef = useRef<HTMLInputElement | null>(null);

  const selectedAlbum = albums.find((a) => a.id === selectedAlbumId) ?? albums[0] ?? null;

  useEffect(() => {
    setDraftSettings(siteSettings);
  }, [siteSettings]);

  useEffect(() => {
    if (selectedAlbum) {
      setSelectedAlbumId(selectedAlbum.id);
      setEditingName(selectedAlbum.name);
      setRenameError(null);
      setRenameSaved(false);
    }
  }, [selectedAlbum?.id, selectedAlbum?.name]);

  const showNotice = (message: string) => {
    setActionError(null);
    setFeedback(message);
    window.setTimeout(() => {
      setFeedback((current) => (current === message ? null : current));
    }, 4500);
  };

  const showError = (err: unknown, fallback: string) => {
    const raw = err instanceof Error ? err.message : fallback;
    const friendly =
      raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')
        ? 'Firebase security rules are not deployed yet. Review firestore.rules and storage.rules before publishing.'
        : fallback;
    setFeedback(null);
    setActionError(friendly);
  };

  const handleSaveText = (event: React.FormEvent) => {
    event.preventDefault();
    const res = onSaveSiteSettings(draftSettings);
    if (!res.ok) {
      setActionError(res.error || 'Could not save site text.');
      return;
    }
    showNotice('saved page text, covers, and playlist settings.');
  };

  const handleSettingsImageFile = async (
    field: 'photosCoverUrl' | 'videosCoverUrl',
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !isValidImageFile(file)) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const next = { ...draftSettings, [field]: dataUrl };
      setDraftSettings(next);
      const res = onSaveSiteSettings(next);
      if (!res.ok) {
        setActionError(res.error || 'Image may be too large for local browser storage.');
        return;
      }
      showNotice('cover updated.');
    } catch {
      setActionError('Could not read selected image.');
    }
  };

  const handleVideoThumbFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !isValidImageFile(file)) return;
    try {
      const dataUrl = await readFileAsDataUrl(file);
      setNewVideoThumbUrl(dataUrl);
    } catch {
      setActionError('Could not read thumbnail image.');
    }
  };

  const handleAddVideo = (event: React.FormEvent) => {
    event.preventDefault();
    const title = newVideoTitle.trim();
    const url = newVideoUrl.trim();
    if (!title || !url) {
      setActionError('please enter both a video title and a link.');
      return;
    }
    const embed = parseVideoEmbed(url);
    if (embed.kind === 'none') {
      setActionError('please paste a valid YouTube link or direct https:// video URL.');
      return;
    }
    const item: VideoItem = {
      id: generateId('video'),
      title,
      videoUrl: url,
      thumbnailUrl: newVideoThumbUrl.trim() || undefined,
      createdAt: new Date().toISOString(),
    };
    const res = onSaveVideos([item, ...videos]);
    if (!res.ok) {
      setActionError(res.error || 'Could not save video.');
      return;
    }
    setNewVideoTitle('');
    setNewVideoUrl('');
    setNewVideoThumbUrl('');
    showNotice('video added.');
  };

  const handleCreateAlbumSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const validation = validateAlbumName(newAlbumName);
    if (!validation.valid) {
      setNewAlbumError(validation.error || 'Please enter an album name.');
      return;
    }
    setBusyMessage('Creating album...');
    try {
      const createdId = await onCreateAlbum(newAlbumName.trim());
      setSelectedAlbumId(createdId);
      setNewAlbumName('');
      setNewAlbumError(null);
      showNotice('Album created.');
    } catch (err) {
      showError(err, 'Could not create album.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleRenameSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedAlbum) return;
    const validation = validateAlbumName(editingName);
    if (!validation.valid) {
      setRenameError(validation.error || 'Please enter a valid album name.');
      return;
    }
    setBusyMessage('Saving album name...');
    try {
      await onRenameAlbum(selectedAlbum.id, editingName.trim());
      setRenameError(null);
      setRenameSaved(true);
      showNotice('Album name updated.');
      window.setTimeout(() => setRenameSaved(false), 2000);
    } catch (err) {
      showError(err, 'Could not rename album.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleTogglePublished = async () => {
    if (!selectedAlbum) return;
    const nextPublished = !selectedAlbum.published;
    setBusyMessage(nextPublished ? 'Publishing album...' : 'Moving album to draft...');
    try {
      await onTogglePublishAlbum(selectedAlbum.id, nextPublished);
      showNotice(
        nextPublished
          ? `"${selectedAlbum.name}" is now visible to visitors.`
          : `"${selectedAlbum.name}" is now private (draft).`
      );
    } catch (err) {
      showError(err, 'Could not update album visibility.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleCoverUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file || !selectedAlbum) return;
    if (!isValidImageFile(file)) {
      setActionError('Please choose a valid image file for the album cover.');
      return;
    }
    const sizeCheck = validateOriginalFileSize(file.size);
    if (!sizeCheck.valid) {
      setActionError(sizeCheck.error || 'Cover image is too large.');
      return;
    }

    setBusyMessage('Uploading album cover...');
    try {
      await onUpdateCoverFile(selectedAlbum.id, file);
      showNotice('Album cover updated.');
    } catch (err) {
      showError(err, 'Could not upload the album cover.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handlePhotosUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = event.target.files;
    event.target.value = '';
    if (!fileList || fileList.length === 0 || !selectedAlbum) return;

    const validFiles: File[] = [];
    for (const file of Array.from(fileList)) {
      if (!isValidImageFile(file)) continue;
      if (!validateOriginalFileSize(file.size).valid) continue;
      validFiles.push(file);
    }

    if (validFiles.length === 0) {
      setActionError('Please select valid image files (up to 40 MB each).');
      return;
    }

    setBusyMessage(`Uploading ${validFiles.length} uncompressed original(s)...`);
    try {
      const count = await onUploadPhotos(selectedAlbum, uploadCategory, validFiles, (msg) =>
        setBusyMessage(msg)
      );
      setGalleryTab(uploadCategory);
      showNotice(
        `Uploaded ${count} original ${count === 1 ? 'photograph' : 'photographs'} to ${uploadCategory}.`
      );
    } catch (err) {
      showError(err, 'One or more photographs could not be uploaded.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleMigrate = async () => {
    setBusyMessage('Starting migration to Firebase...');
    try {
      const summary = await onMigrateLocalArchive((msg) => setBusyMessage(msg));
      showNotice(summary);
    } catch (err) {
      showError(err, 'Migration failed. Ensure Firestore and Storage rules are deployed.');
    } finally {
      setBusyMessage(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);

    if (target.type === 'video') {
      const res = onSaveVideos(videos.filter((v) => v.id !== target.video.id));
      if (!res.ok) {
        setActionError(res.error || 'Could not delete video.');
      } else {
        showNotice(`Deleted video "${target.video.title}".`);
      }
      return;
    }

    setBusyMessage(target.type === 'album' ? 'Deleting album...' : 'Deleting photograph...');
    try {
      if (target.type === 'album') {
        const remaining = albums.filter((a) => a.id !== target.album.id);
        await onDeleteAlbum(target.album);
        setSelectedAlbumId(remaining[0]?.id ?? '');
        showNotice(`Deleted album "${target.album.name}".`);
      } else {
        await onDeletePhoto(target.albumId, target.photo);
        showNotice('Photograph deleted.');
      }
    } catch (err) {
      showError(err, 'Delete operation failed.');
    } finally {
      setBusyMessage(null);
    }
  };

  const isBusy = busyMessage !== null;
  const selectedPhotos = selectedAlbum ? getPhotosByCategory(selectedAlbum, galleryTab) : [];
  const selectedCounts = selectedAlbum ? getAlbumPhotoCounts(selectedAlbum) : null;
  const musicPreview = parseMusicEmbed(draftSettings.musicUrl);

  return (
    <main className="min-h-screen w-full px-4 sm:px-8 py-6 sm:py-8">
      <div className="max-w-5xl mx-auto bunny-shell p-2.5 sm:p-3">
        <div className="bunny-inner p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b-2 border-[#d9c7f2]">
            <div>
              <button
                type="button"
                onClick={onBackHome}
                className="bunny-pill-plain px-3.5 py-1 text-xs font-semibold"
              >
                ← back to site
              </button>
              <div className="mt-3 flex items-center gap-2.5">
                <TulipDuo className="w-9 h-8 shrink-0" />
                <h1 className="font-display text-3xl font-semibold text-[#b45ec9]">admin</h1>
              </div>
              <p className="mt-1 text-xs font-semibold text-[#7b65aa] break-all">
                {adminEmail} · {dataMode === 'cloud' ? 'firebase connected' : 'rules pending deployment'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasLocalArchiveToMigrate && (
                <button
                  type="button"
                  disabled={isBusy}
                  onClick={() => void handleMigrate()}
                  className="bunny-pill-solid inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold disabled:opacity-60 whitespace-nowrap"
                >
                  <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>migrate local albums</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="bunny-pill-plain inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>sign out</span>
              </button>
            </div>
          </div>

          {/* Section tabs */}
          <div role="tablist" aria-label="Admin sections" className="flex flex-wrap items-center gap-2.5 mt-5">
            {(
              [
                { id: 'home', label: 'home, text & music' },
                { id: 'albums', label: `photo albums (${albums.length})` },
                { id: 'videos', label: `videos (${videos.length})` },
              ] as { id: AdminTab; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`bunny-tab px-4 py-1.5 text-sm font-semibold whitespace-nowrap ${
                  activeTab === tab.id ? 'bunny-pill-solid' : 'bunny-pill-plain text-[#6a569e]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {cloudNotice && (
            <p role="status" className="mt-5 text-xs font-semibold text-[#5c498c] bg-[#fffaf5] border-2 border-[#cbb5f8] rounded-xl px-4 py-3 leading-relaxed">
              {cloudNotice}
            </p>
          )}

          {busyMessage && (
            <p role="status" className="mt-5 text-xs font-bold text-[#5c498c] bg-[#ede4fc] border-2 border-[#7d6dc4] rounded-xl px-4 py-2.5">
              {busyMessage}
            </p>
          )}

          {actionError && (
            <p role="alert" className="mt-5 text-xs font-bold text-[#9b2c68] bg-[#ffeef5] border-2 border-[#e08bb6] rounded-xl px-4 py-2.5">
              {actionError}
            </p>
          )}

          {feedback && (
            <p role="status" className="mt-5 text-xs font-bold text-[#4a6f6b] bg-[#ecfaf6] border-2 border-[#8ec9bd] rounded-xl px-4 py-2.5 flex items-center gap-2">
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{feedback}</span>
            </p>
          )}

          {/* TAB 1: HOME, TEXT & MUSIC */}
          {activeTab === 'home' && (
            <form onSubmit={handleSaveText} className="mt-7 space-y-6 max-w-2xl">
              <p className="text-xs font-semibold text-[#7b65aa] leading-relaxed">
                edit every heading, line, cover picture, and playlist link shown on the site. these save in this browser right now (photo albums still use firebase once rules are deployed).
              </p>

              <div>
                <label htmlFor="home-title" className="block text-sm font-bold text-[#5c498c] mb-1">
                  front page title
                </label>
                <input
                  id="home-title"
                  type="text"
                  value={draftSettings.homeTitle}
                  onChange={(e) => setDraftSettings({ ...draftSettings, homeTitle: e.target.value })}
                  className="bunny-input w-full px-3.5 py-2 text-sm font-semibold"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-3 border-t-2 border-dashed border-[#d9c7f2]">
                <div className="space-y-3 bg-white/70 border-2 border-[#cbb5f8] rounded-2xl p-4">
                  <div>
                    <label htmlFor="photos-label" className="block text-sm font-bold text-[#b45ec9] mb-1">
                      photos label
                    </label>
                    <input
                      id="photos-label"
                      type="text"
                      value={draftSettings.photosLabel}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, photosLabel: e.target.value })
                      }
                      className="bunny-input w-full px-3 py-2 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#7b65aa] mb-1.5">photos front box image</label>
                    <div className="flex items-center gap-3">
                      <div className="bunny-photo-well w-16 h-16 shrink-0">
                        <ArchiveImage
                          src={draftSettings.photosCoverUrl}
                          alt="photos cover"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <input
                        ref={photosCoverInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleSettingsImageFile('photosCoverUrl', e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => photosCoverInputRef.current?.click()}
                        className="bunny-pill-plain px-3.5 py-1.5 text-xs font-semibold"
                      >
                        upload image
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="photos-subtitle" className="block text-xs font-bold text-[#7b65aa] mb-1">
                      photos page line
                    </label>
                    <textarea
                      id="photos-subtitle"
                      rows={2}
                      value={draftSettings.photosSubtitle}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, photosSubtitle: e.target.value })
                      }
                      className="bunny-input w-full px-3 py-2 text-sm font-semibold"
                    />
                  </div>
                </div>

                <div className="space-y-3 bg-white/70 border-2 border-[#cbb5f8] rounded-2xl p-4">
                  <div>
                    <label htmlFor="videos-label" className="block text-sm font-bold text-[#b45ec9] mb-1">
                      videos label
                    </label>
                    <input
                      id="videos-label"
                      type="text"
                      value={draftSettings.videosLabel}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, videosLabel: e.target.value })
                      }
                      className="bunny-input w-full px-3 py-2 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#7b65aa] mb-1.5">videos front box image</label>
                    <div className="flex items-center gap-3">
                      <div className="bunny-photo-well w-16 h-16 shrink-0">
                        <ArchiveImage
                          src={draftSettings.videosCoverUrl}
                          alt="videos cover"
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <input
                        ref={videosCoverInputRef}
                        type="file"
                        accept="image/*"
                        onChange={(e) => void handleSettingsImageFile('videosCoverUrl', e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => videosCoverInputRef.current?.click()}
                        className="bunny-pill-plain px-3.5 py-1.5 text-xs font-semibold"
                      >
                        upload image
                      </button>
                    </div>
                  </div>
                  <div>
                    <label htmlFor="videos-subtitle" className="block text-xs font-bold text-[#7b65aa] mb-1">
                      videos page line
                    </label>
                    <textarea
                      id="videos-subtitle"
                      rows={2}
                      value={draftSettings.videosSubtitle}
                      onChange={(e) =>
                        setDraftSettings({ ...draftSettings, videosSubtitle: e.target.value })
                      }
                      className="bunny-input w-full px-3 py-2 text-sm font-semibold"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t-2 border-dashed border-[#d9c7f2] space-y-3">
                <div>
                  <label htmlFor="music-label" className="block text-sm font-bold text-[#5c498c] mb-1">
                    music player box text
                  </label>
                  <input
                    id="music-label"
                    type="text"
                    value={draftSettings.musicLabel}
                    onChange={(e) => setDraftSettings({ ...draftSettings, musicLabel: e.target.value })}
                    className="bunny-input w-full px-3.5 py-2 text-sm font-semibold"
                  />
                </div>
                <div>
                  <label htmlFor="music-url" className="block text-sm font-bold text-[#5c498c] mb-1">
                    playlist link (Spotify, YouTube playlist/video, SoundCloud, or direct MP3 URL)
                  </label>
                  <input
                    id="music-url"
                    type="url"
                    value={draftSettings.musicUrl}
                    onChange={(e) => setDraftSettings({ ...draftSettings, musicUrl: e.target.value })}
                    placeholder="https://open.spotify.com/playlist/..."
                    className="bunny-input w-full px-3.5 py-2 text-sm font-semibold"
                  />
                  {draftSettings.musicUrl && musicPreview.kind === 'none' && (
                    <p className="mt-1 text-xs font-bold text-[#9b2c68]">
                      couldn&apos;t recognize that link — try a Spotify, YouTube, SoundCloud, or .mp3 URL.
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button type="submit" className="bunny-pill-solid px-5 py-2 text-sm font-semibold">
                  save changes
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDraftSettings(DEFAULT_SITE_SETTINGS);
                    onSaveSiteSettings(DEFAULT_SITE_SETTINGS);
                    showNotice('reset text to defaults.');
                  }}
                  className="bunny-pill-plain px-4 py-2 text-sm font-semibold"
                >
                  reset defaults
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: PHOTO ALBUMS (existing Firebase CRUD preserved) */}
          {activeTab === 'albums' && (
            <div className="mt-7 grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-8 items-start">
              <aside className="space-y-5">
                <form
                  onSubmit={(e) => void handleCreateAlbumSubmit(e)}
                  noValidate
                  className="bg-white/75 border-2 border-[#cbb5f8] rounded-2xl p-4"
                >
                  <label htmlFor="new-album-name" className="block text-xs font-bold text-[#b45ec9] mb-1.5">
                    create new album
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="new-album-name"
                      type="text"
                      value={newAlbumName}
                      onChange={(e) => {
                        setNewAlbumName(e.target.value);
                        if (newAlbumError) setNewAlbumError(null);
                      }}
                      placeholder="album name"
                      className="bunny-input min-w-0 flex-1 px-3 py-2 text-sm font-semibold"
                    />
                    <button
                      type="submit"
                      disabled={isBusy}
                      aria-label="Create album"
                      className="bunny-pill-solid px-3 py-2 disabled:opacity-60 shrink-0"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  {newAlbumError && (
                    <p role="alert" className="mt-1 text-xs font-bold text-[#9b2c68]">
                      {newAlbumError}
                    </p>
                  )}
                </form>

                <div className="bg-white/75 border-2 border-[#cbb5f8] rounded-2xl p-3">
                  <p className="text-xs font-bold text-[#7b65aa] px-2 pb-2 border-b-2 border-dashed border-[#dfd0fc]">
                    albums ({albums.length})
                  </p>
                  {albums.length === 0 ? (
                    <p className="pt-3 px-2 text-xs font-semibold text-[#8470ad]">no albums yet.</p>
                  ) : (
                    <ul className="mt-2 space-y-1.5">
                      {albums.map((album) => {
                        const counts = getAlbumPhotoCounts(album);
                        const active = selectedAlbum?.id === album.id;
                        return (
                          <li key={album.id}>
                            <button
                              type="button"
                              onClick={() => setSelectedAlbumId(album.id)}
                              className={`w-full p-2 text-left flex items-center gap-3 rounded-xl border-2 transition-colors ${
                                active
                                  ? 'bg-[#efe2fb] border-[#9685d1]'
                                  : 'bg-transparent border-transparent hover:bg-[#f5ecfc]'
                              }`}
                            >
                              <div className="w-11 h-11 rounded-xl border-2 border-[#7d6dc4] overflow-hidden shrink-0">
                                <ArchiveImage
                                  src={album.coverUrl}
                                  alt={album.name}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              <div className="min-w-0 flex-1">
                                <p className={`text-sm font-bold truncate ${active ? 'text-[#b45ec9]' : 'text-[#5c498c]'}`}>
                                  {album.name}
                                </p>
                                <p className="text-[11px] font-semibold text-[#8470ad] tabular-nums">
                                  {album.published ? 'published' : 'draft'} · {counts.total} photos
                                </p>
                              </div>
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </div>
              </aside>

              <section aria-label="Album editor" className="min-w-0">
                {!selectedAlbum ? (
                  <div className="bg-white/70 border-2 border-[#cbb5f8] rounded-2xl p-10 text-center">
                    <SittingBunny className="w-14 h-14 mx-auto mb-2" />
                    <p className="font-display text-lg text-[#b45ec9]">select or create an album</p>
                  </div>
                ) : (
                  <div className="space-y-7">
                    <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 p-5 bg-white/75 border-2 border-[#cbb5f8] rounded-2xl">
                      <div>
                        <div className="bunny-photo-well aspect-square overflow-hidden">
                          <ArchiveImage
                            src={selectedAlbum.coverUrl}
                            alt={`${selectedAlbum.name} cover`}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <input
                          ref={coverInputRef}
                          type="file"
                          accept="image/*"
                          onChange={(e) => void handleCoverUpload(e)}
                          className="hidden"
                        />
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => coverInputRef.current?.click()}
                          className="mt-3 w-full py-2 px-3 text-xs font-semibold bunny-pill-plain inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>change cover</span>
                        </button>
                      </div>

                      <div className="flex flex-col justify-between gap-5">
                        <form onSubmit={(e) => void handleRenameSubmit(e)} noValidate>
                          <label htmlFor="edit-album-name" className="block text-xs font-bold text-[#b45ec9] mb-1">
                            album name
                          </label>
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              id="edit-album-name"
                              type="text"
                              value={editingName}
                              onChange={(e) => {
                                setEditingName(e.target.value);
                                if (renameError) setRenameError(null);
                                if (renameSaved) setRenameSaved(false);
                              }}
                              className="bunny-input flex-1 px-3 py-2 text-sm font-semibold"
                            />
                            <button
                              type="submit"
                              disabled={isBusy}
                              className="bunny-pill-solid px-4 py-2 text-xs font-semibold disabled:opacity-60 whitespace-nowrap"
                            >
                              {renameSaved ? 'saved' : 'save name'}
                            </button>
                          </div>
                          {renameError && (
                            <p role="alert" className="mt-1 text-xs font-bold text-[#9b2c68]">
                              {renameError}
                            </p>
                          )}
                          {selectedCounts && (
                            <p className="mt-2.5 text-xs font-semibold text-[#7b65aa] tabular-nums">
                              {selectedAlbum.published ? 'public (published)' : 'private (draft)'} · {selectedCounts.digicam} DIGICAM · {selectedCounts.phone} PHONE
                            </p>
                          )}
                        </form>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleTogglePublished()}
                            className="bunny-pill-plain px-3.5 py-2 text-xs font-semibold disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            {selectedAlbum.published ? (
                              <>
                                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>unpublish (draft)</span>
                              </>
                            ) : (
                              <>
                                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>publish album</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => onViewAlbumPublic(selectedAlbum.id)}
                            className="bunny-pill-plain px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>open album</span>
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setPendingDelete({ type: 'album', album: selectedAlbum })}
                            className="px-3.5 py-2 text-xs font-bold rounded-xl border-2 border-[#e08bb6] text-[#9b2c68] bg-[#ffeef5] hover:bg-[#ffe0ee] disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>delete album</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Upload photos */}
                    <div className="p-5 bg-white/75 border-2 border-[#cbb5f8] rounded-2xl">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                        <div>
                          <h2 className="font-display text-lg font-semibold text-[#b45ec9]">upload photographs</h2>
                          <p className="text-xs font-semibold text-[#7b65aa]">
                            originals upload untouched at full resolution. thumbnails are generated separately.
                          </p>
                        </div>
                        <div role="group" aria-label="Upload category" className="inline-flex gap-2 self-start">
                          <button
                            type="button"
                            onClick={() => setUploadCategory('DIGICAM')}
                            className={`bunny-tab px-3.5 py-1.5 text-xs font-semibold ${
                              uploadCategory === 'DIGICAM' ? 'bunny-pill-solid' : 'bunny-pill-plain'
                            }`}
                          >
                            DIGICAM
                          </button>
                          <button
                            type="button"
                            onClick={() => setUploadCategory('PHONE')}
                            className={`bunny-tab px-3.5 py-1.5 text-xs font-semibold ${
                              uploadCategory === 'PHONE' ? 'bunny-pill-solid' : 'bunny-pill-plain'
                            }`}
                          >
                            PHONE
                          </button>
                        </div>
                      </div>

                      <input
                        ref={photosInputRef}
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(e) => void handlePhotosUpload(e)}
                        className="hidden"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => photosInputRef.current?.click()}
                        className="w-full py-7 px-5 border-2 border-dashed border-[#9685d1] rounded-2xl bg-[#fbf6ff] hover:bg-[#f2e7fd] flex flex-col items-center justify-center gap-1.5 text-center disabled:opacity-60"
                      >
                        <Upload className="w-5 h-5 text-[#b45ec9]" aria-hidden="true" />
                        <span className="text-sm font-bold text-[#5c498c]">
                          {isBusy ? busyMessage : `upload uncompressed photos to ${uploadCategory}`}
                        </span>
                        <span className="text-xs font-semibold text-[#8470ad]">
                          JPEG, PNG, WebP, or HEIC (up to 40 MB each)
                        </span>
                      </button>
                    </div>

                    {/* Manage existing photos */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
                        <div role="tablist" aria-label="Manage album category" className="inline-flex gap-2">
                          <button
                            type="button"
                            role="tab"
                            aria-selected={galleryTab === 'DIGICAM'}
                            onClick={() => setGalleryTab('DIGICAM')}
                            className={`bunny-tab px-4 py-1.5 text-xs font-semibold ${
                              galleryTab === 'DIGICAM' ? 'bunny-pill-solid' : 'bunny-pill-plain'
                            }`}
                          >
                            DIGICAM ({selectedCounts?.digicam ?? 0})
                          </button>
                          <button
                            type="button"
                            role="tab"
                            aria-selected={galleryTab === 'PHONE'}
                            onClick={() => setGalleryTab('PHONE')}
                            className={`bunny-tab px-4 py-1.5 text-xs font-semibold ${
                              galleryTab === 'PHONE' ? 'bunny-pill-solid' : 'bunny-pill-plain'
                            }`}
                          >
                            PHONE ({selectedCounts?.phone ?? 0})
                          </button>
                        </div>
                        <p className="text-xs font-bold text-[#7b65aa] tabular-nums">
                          {selectedPhotos.length} {selectedPhotos.length === 1 ? 'photo' : 'photos'}
                        </p>
                      </div>

                      {selectedPhotos.length === 0 ? (
                        <p className="py-10 text-center text-sm font-semibold text-[#7b65aa] bg-white/70 border-2 border-[#cbb5f8] rounded-2xl">
                          no {galleryTab.toLowerCase()} photos in this album yet.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                          {selectedPhotos.map((photo) => {
                            const isCover = selectedAlbum.coverUrl === photo.originalUrl;
                            const sizeLabel = formatFileSize(photo.originalSizeBytes);
                            return (
                              <article key={photo.id} className="bunny-photo-shell !p-2">
                                <div className="bunny-photo-well aspect-square overflow-hidden">
                                  <ArchiveImage
                                    src={photo.thumbnailUrl}
                                    alt={photo.title}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <div className="pt-2 px-1 space-y-1.5">
                                  <div>
                                    <p className="text-xs font-bold text-[#5c498c] truncate">{photo.title}</p>
                                    {(photo.width || sizeLabel) && (
                                      <p className="text-[11px] font-semibold text-[#8470ad] tabular-nums">
                                        {photo.width && photo.height ? `${photo.width}×${photo.height}` : ''}
                                        {photo.width && sizeLabel ? ' · ' : ''}
                                        {sizeLabel ?? ''}
                                      </p>
                                    )}
                                  </div>
                                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-[#e4d5f8]">
                                    <button
                                      type="button"
                                      disabled={isCover || isBusy}
                                      onClick={() => {
                                        void onSetCoverFromPhoto(selectedAlbum.id, photo)
                                          .then(() => showNotice('Album cover updated.'))
                                          .catch((err) => showError(err, 'Could not update cover.'));
                                      }}
                                      className="text-xs font-bold text-[#6c54a3] hover:text-[#b45ec9] disabled:text-[#a898c9]"
                                    >
                                      {isCover ? 'current cover' : 'set as cover'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isBusy}
                                      onClick={() =>
                                        setPendingDelete({
                                          type: 'photo',
                                          albumId: selectedAlbum.id,
                                          photo,
                                        })
                                      }
                                      aria-label={`Delete ${photo.title}`}
                                      className="text-xs font-bold text-[#b83276] hover:underline disabled:opacity-50"
                                    >
                                      delete
                                    </button>
                                  </div>
                                </div>
                              </article>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </section>
            </div>
          )}

          {/* TAB 3: VIDEOS */}
          {activeTab === 'videos' && (
            <div className="mt-7 space-y-7 max-w-3xl">
              <form onSubmit={handleAddVideo} className="bg-white/75 border-2 border-[#cbb5f8] rounded-2xl p-5 space-y-4">
                <h2 className="font-display text-lg font-semibold text-[#b45ec9]">add a video</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="video-title" className="block text-xs font-bold text-[#7b65aa] mb-1">
                      title
                    </label>
                    <input
                      id="video-title"
                      type="text"
                      value={newVideoTitle}
                      onChange={(e) => setNewVideoTitle(e.target.value)}
                      placeholder="beach sunset clip"
                      className="bunny-input w-full px-3 py-2 text-sm font-semibold"
                    />
                  </div>
                  <div>
                    <label htmlFor="video-url" className="block text-xs font-bold text-[#7b65aa] mb-1">
                      YouTube link or direct .mp4 / .webm URL
                    </label>
                    <input
                      id="video-url"
                      type="url"
                      value={newVideoUrl}
                      onChange={(e) => setNewVideoUrl(e.target.value)}
                      placeholder="https://youtube.com/watch?v=..."
                      className="bunny-input w-full px-3 py-2 text-sm font-semibold"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <input
                    ref={videoThumbInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleVideoThumbFile(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => videoThumbInputRef.current?.click()}
                    className="bunny-pill-plain px-3.5 py-1.5 text-xs font-semibold"
                  >
                    {newVideoThumbUrl ? 'change thumbnail' : 'optional thumbnail image'}
                  </button>
                  <button type="submit" className="bunny-pill-solid px-4 py-1.5 text-xs font-semibold">
                    add video
                  </button>
                </div>
              </form>

              {videos.length === 0 ? (
                <p className="text-sm font-semibold text-[#7b65aa]">no videos added yet.</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5">
                  {videos.map((video) => {
                    const embed = parseVideoEmbed(video.videoUrl);
                    const thumb =
                      video.thumbnailUrl ||
                      (embed.kind === 'youtube' ? embed.thumbnailUrl : '');
                    return (
                      <article key={video.id} className="bunny-photo-shell !p-2">
                        <div className="bunny-photo-well aspect-square overflow-hidden">
                          <ArchiveImage
                            src={thumb}
                            alt={video.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="pt-2 px-1 flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-[#5c498c] truncate">{video.title}</p>
                          <button
                            type="button"
                            onClick={() => setPendingDelete({ type: 'video', video })}
                            className="text-xs font-bold text-[#b83276] hover:underline shrink-0"
                          >
                            delete
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {pendingDelete && (
        <ConfirmDialog
          title={
            pendingDelete.type === 'album'
              ? 'delete album?'
              : pendingDelete.type === 'video'
              ? 'delete video?'
              : 'delete photograph?'
          }
          description={
            pendingDelete.type === 'album'
              ? `This will permanently remove "${pendingDelete.album.name}" and its photographs from cloud storage.`
              : pendingDelete.type === 'video'
              ? `This will remove "${pendingDelete.video.title}" from the videos page.`
              : `This will permanently remove "${pendingDelete.photo.title}" from ${galleryTab}.`
          }
          confirmLabel="delete"
          cancelLabel="cancel"
          onConfirm={() => void handleConfirmDelete()}
          onCancel={() => setPendingDelete(null)}
        />
      )}
    </main>
  );
}
