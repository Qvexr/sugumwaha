/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { AdminDashboardView } from './AdminDashboardView';
import { AdminLoginView } from './AdminLoginView';
import { AlbumView } from './AlbumView';
import { HomeView } from './HomeView';
import { Lightbox } from './Lightbox';
import { PhotosView } from './PhotosView';
import { VideosView } from './VideosView';
import { SEED_ALBUMS } from './seedAlbums';
import {
  auth,
  googleProvider,
  isPermissionOrRulesError,
  testConnection,
} from './firebase';
import {
  checkIsAdmin,
  createCloudAlbum,
  deleteCloudAlbum,
  deleteCloudPhoto,
  fetchCloudAlbums,
  migrateLocalAlbumsToCloud,
  renameCloudAlbum,
  setCloudAlbumCoverFromUrl,
  setCloudAlbumPublished,
  uploadCloudAlbumCover,
  uploadCloudPhotos,
} from './firebaseArchive';
import type {
  AdminSession,
  Album,
  AppView,
  DataSourceMode,
  PhotoCategory,
  PhotoItem,
  SiteSettings,
  VideoItem,
} from './archiveTypes';
import {
  DEFAULT_COVER_FALLBACK,
  loadArchiveFromStorage,
  loadLocalArchive,
  setAlbumPublishedRecord,
} from './archive';
import {
  loadSiteSettings,
  loadVideos,
  saveSiteSettings,
  saveVideos,
} from './siteContent';

interface LightboxState {
  albumName: string;
  category: PhotoCategory;
  photos: PhotoItem[];
  index: number;
}

const EMPTY_SESSION: AdminSession = {
  authenticated: false,
  isAuthorizedAdmin: false,
  uid: '',
  email: '',
  displayName: '',
  emailVerified: false,
};

export default function App() {
  const [albums, setAlbums] = useState<Album[]>(() => loadArchiveFromStorage(SEED_ALBUMS));
  const [siteSettings, setSiteSettings] = useState<SiteSettings>(() => loadSiteSettings());
  const [videos, setVideos] = useState<VideoItem[]>(() => loadVideos());
  const [dataMode, setDataMode] = useState<DataSourceMode>('local-preview');
  const [cloudNotice, setCloudNotice] = useState<string | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminSession, setAdminSession] = useState<AdminSession>(EMPTY_SESSION);

  const [view, setView] = useState<AppView>('home');
  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<PhotoCategory>('DIGICAM');
  const [lightbox, setLightbox] = useState<LightboxState | null>(null);

  // Startup connectivity probe
  useEffect(() => {
    void testConnection();
  }, []);

  // Subscribe to Firebase Authentication state
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!user) {
        setAdminSession(EMPTY_SESSION);
        setAuthReady(true);
        return;
      }
      const isAuthorized = await checkIsAdmin(user.uid, user.email, user.emailVerified);
      setAdminSession({
        authenticated: true,
        isAuthorizedAdmin: isAuthorized,
        uid: user.uid,
        email: user.email ?? '',
        displayName: user.displayName ?? '',
        emailVerified: user.emailVerified,
      });
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Keep document title in sync with editable homeTitle
  useEffect(() => {
    if (siteSettings.homeTitle.trim()) {
      document.title = siteSettings.homeTitle.trim();
    }
  }, [siteSettings.homeTitle]);

  // Load published albums for visitors, or all albums (incl. drafts) for verified admins
  const refreshAlbums = useCallback(async (includeUnpublished: boolean) => {
    try {
      const cloudAlbums = await fetchCloudAlbums(includeUnpublished);
      setDataMode('cloud');
      if (cloudAlbums.length > 0) {
        setAlbums(cloudAlbums);
        setCloudNotice(null);
      } else {
        setAlbums([]);
        setCloudNotice(
          includeUnpublished
            ? 'Cloud Firestore is connected and empty. Create an album or migrate your local archive.'
            : null
        );
      }
    } catch (error) {
      if (isPermissionOrRulesError(error)) {
        setDataMode('local-preview');
        setCloudNotice(
          'Firebase is provisioned, but security rules (firestore.rules & storage.rules) have not been deployed yet. Showing preview albums until you review and deploy.'
        );
        setAlbums(loadArchiveFromStorage(SEED_ALBUMS));
      } else {
        console.error('Failed loading albums from Firestore:', error);
      }
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void refreshAlbums(adminSession.isAuthorizedAdmin);
  }, [authReady, adminSession.isAuthorizedAdmin, refreshAlbums]);

  const activeAlbum = useMemo(
    () => albums.find((album) => album.id === selectedAlbumId) ?? null,
    [albums, selectedAlbumId]
  );

  // Visitors see only published albums even in preview mode
  const visibleAlbums = useMemo(
    () => (adminSession.isAuthorizedAdmin ? albums : albums.filter((a) => a.published)),
    [adminSession.isAuthorizedAdmin, albums]
  );

  const localArchiveCandidate = useMemo(() => {
    return loadLocalArchive() ?? SEED_ALBUMS;
  }, []);

  const handleNavigate = useCallback((nextView: AppView) => {
    setView(nextView);
    setLightbox(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleOpenAlbum = useCallback((albumId: string) => {
    setSelectedAlbumId(albumId);
    setActiveCategory('DIGICAM');
    setView('album');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleOpenPhoto = useCallback(
    (photos: PhotoItem[], index: number) => {
      if (!activeAlbum) return;
      setLightbox({
        albumName: activeAlbum.name,
        category: activeCategory,
        photos,
        index,
      });
    },
    [activeAlbum, activeCategory]
  );

  const handleSaveSiteSettings = useCallback((next: SiteSettings) => {
    const res = saveSiteSettings(next);
    if (res.ok) setSiteSettings(next);
    return res;
  }, []);

  const handleSaveVideos = useCallback((next: VideoItem[]) => {
    const res = saveVideos(next);
    if (res.ok) setVideos(next);
    return res;
  }, []);

  const handleGoogleSignIn = useCallback(async () => {
    await signInWithPopup(auth, googleProvider);
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setView('home');
  }, []);

  const handleCreateAlbum = useCallback(
    async (name: string): Promise<string> => {
      const created = await createCloudAlbum({
        name,
        coverUrl: DEFAULT_COVER_FALLBACK,
        published: false,
        uid: adminSession.uid,
      });
      setAlbums((prev) => [created, ...prev]);
      return created.id;
    },
    [adminSession.uid]
  );

  const handleRenameAlbum = useCallback(async (albumId: string, newName: string) => {
    await renameCloudAlbum(albumId, newName);
    setAlbums((prev) =>
      prev.map((a) => (a.id === albumId ? { ...a, name: newName } : a))
    );
  }, []);

  const handleTogglePublishAlbum = useCallback(async (albumId: string, published: boolean) => {
    await setCloudAlbumPublished(albumId, published);
    setAlbums((prev) => setAlbumPublishedRecord(prev, albumId, published));
  }, []);

  const handleUpdateCoverFile = useCallback(
    async (albumId: string, file: File) => {
      const target = albums.find((a) => a.id === albumId);
      const { coverUrl, coverStoragePath } = await uploadCloudAlbumCover(
        albumId,
        file,
        target?.coverStoragePath
      );
      setAlbums((prev) =>
        prev.map((a) =>
          a.id === albumId ? { ...a, coverUrl, coverStoragePath } : a
        )
      );
    },
    [albums]
  );

  const handleSetCoverFromPhoto = useCallback(async (albumId: string, photo: PhotoItem) => {
    await setCloudAlbumCoverFromUrl(albumId, photo.originalUrl);
    setAlbums((prev) =>
      prev.map((a) =>
        a.id === albumId ? { ...a, coverUrl: photo.originalUrl } : a
      )
    );
  }, []);

  const handleDeleteAlbum = useCallback(async (album: Album) => {
    await deleteCloudAlbum(album);
    setAlbums((prev) => prev.filter((a) => a.id !== album.id));
    setSelectedAlbumId((prevId) => (prevId === album.id ? null : prevId));
  }, []);

  const handleUploadPhotos = useCallback(
    async (
      album: Album,
      category: PhotoCategory,
      files: File[],
      onProgress: (message: string) => void
    ): Promise<number> => {
      const uploaded = await uploadCloudPhotos({
        albumId: album.id,
        category,
        files,
        published: album.published,
        uid: adminSession.uid,
        onProgress: (current, total, filename) => {
          onProgress(`Uploading ${current} of ${total}: ${filename} (original quality)...`);
        },
      });
      setAlbums((prev) =>
        prev.map((a) => {
          if (a.id !== album.id) return a;
          const nextPhotos = [...uploaded, ...a.photos];
          return {
            ...a,
            photos: nextPhotos,
            digicamCount: nextPhotos.filter((p) => p.category === 'DIGICAM').length,
            phoneCount: nextPhotos.filter((p) => p.category === 'PHONE').length,
          };
        })
      );
      return uploaded.length;
    },
    [adminSession.uid]
  );

  const handleDeletePhoto = useCallback(async (albumId: string, photo: PhotoItem) => {
    await deleteCloudPhoto(albumId, photo);
    setAlbums((prev) =>
      prev.map((a) => {
        if (a.id !== albumId) return a;
        const nextPhotos = a.photos.filter((p) => p.id !== photo.id);
        return {
          ...a,
          photos: nextPhotos,
          digicamCount: nextPhotos.filter((p) => p.category === 'DIGICAM').length,
          phoneCount: nextPhotos.filter((p) => p.category === 'PHONE').length,
        };
      })
    );
  }, []);

  const handleMigrateLocalArchive = useCallback(
    async (onProgress: (message: string) => void): Promise<string> => {
      const result = await migrateLocalAlbumsToCloud({
        albums: localArchiveCandidate,
        uid: adminSession.uid,
        onProgress,
      });
      await refreshAlbums(true);
      return `Migrated ${result.migratedAlbums} album(s) and ${result.migratedPhotos} photograph(s) to Firebase (${result.skippedAlbums} already existed).`;
    },
    [adminSession.uid, localArchiveCandidate, refreshAlbums]
  );

  return (
    <div className="min-h-screen text-[#5c498c]">
      {view === 'home' && (
        <HomeView
          settings={siteSettings}
          onOpenPhotos={() => handleNavigate('photos')}
          onOpenVideos={() => handleNavigate('videos')}
          onOpenAdmin={() => handleNavigate('admin')}
        />
      )}

      {view === 'photos' && (
        <PhotosView
          settings={siteSettings}
          albums={visibleAlbums}
          onBack={() => handleNavigate('home')}
          onOpenAlbum={handleOpenAlbum}
          onOpenAdmin={() => handleNavigate('admin')}
        />
      )}

      {view === 'videos' && (
        <VideosView
          settings={siteSettings}
          videos={videos}
          onBack={() => handleNavigate('home')}
          onOpenAdmin={() => handleNavigate('admin')}
        />
      )}

      {view === 'album' && activeAlbum && (activeAlbum.published || adminSession.isAuthorizedAdmin) && (
        <AlbumView
          album={activeAlbum}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          onBack={() => handleNavigate('photos')}
          onOpenPhoto={handleOpenPhoto}
        />
      )}

      {view === 'album' && (!activeAlbum || (!activeAlbum.published && !adminSession.isAuthorizedAdmin)) && (
        <PhotosView
          settings={siteSettings}
          albums={visibleAlbums}
          onBack={() => handleNavigate('home')}
          onOpenAlbum={handleOpenAlbum}
          onOpenAdmin={() => handleNavigate('admin')}
        />
      )}

      {view === 'admin' && !adminSession.isAuthorizedAdmin && (
        <AdminLoginView
          session={adminSession}
          onGoogleSignIn={handleGoogleSignIn}
          onSignOut={handleSignOut}
          onCancel={() => handleNavigate('home')}
        />
      )}

      {view === 'admin' && adminSession.isAuthorizedAdmin && (
        <AdminDashboardView
          adminEmail={adminSession.email}
          albums={albums}
          videos={videos}
          siteSettings={siteSettings}
          dataMode={dataMode}
          cloudNotice={cloudNotice}
          hasLocalArchiveToMigrate={localArchiveCandidate.length > 0}
          onSaveSiteSettings={handleSaveSiteSettings}
          onSaveVideos={handleSaveVideos}
          onCreateAlbum={handleCreateAlbum}
          onRenameAlbum={handleRenameAlbum}
          onTogglePublishAlbum={handleTogglePublishAlbum}
          onUpdateCoverFile={handleUpdateCoverFile}
          onSetCoverFromPhoto={handleSetCoverFromPhoto}
          onDeleteAlbum={handleDeleteAlbum}
          onUploadPhotos={handleUploadPhotos}
          onDeletePhoto={handleDeletePhoto}
          onMigrateLocalArchive={handleMigrateLocalArchive}
          onViewAlbumPublic={handleOpenAlbum}
          onBackHome={() => handleNavigate('home')}
          onSignOut={handleSignOut}
        />
      )}

      {lightbox && (
        <Lightbox
          albumName={lightbox.albumName}
          category={lightbox.category}
          photos={lightbox.photos}
          currentIndex={lightbox.index}
          onChangeIndex={(nextIndex) =>
            setLightbox((prev) => (prev ? { ...prev, index: nextIndex } : null))
          }
          onClose={() => setLightbox(null)}
        />
      )}
    </div>
  );
}
