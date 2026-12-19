import type { Album, AlbumPhotoCounts, PhotoCategory, PhotoItem } from './archiveTypes';

export const ARCHIVE_STORAGE_KEY = 'sugumwah_archive_v1';
export const MAX_ALBUM_NAME_LENGTH = 60;
export const MAX_ORIGINAL_FILE_BYTES = 40 * 1024 * 1024; // 40 MB matches storage.rules
export const DEFAULT_COVER_FALLBACK = '/cover_monsoon_goa_1797699900321.jpg';

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function validateAlbumName(name: string): ValidationResult {
  const trimmed = name.trim();
  if (!trimmed) {
    return { valid: false, error: 'Please enter an album name.' };
  }
  if (trimmed.length > MAX_ALBUM_NAME_LENGTH) {
    return {
      valid: false,
      error: `Album name must be ${MAX_ALBUM_NAME_LENGTH} characters or fewer.`,
    };
  }
  return { valid: true };
}

export function validateOriginalFileSize(sizeBytes: number): ValidationResult {
  if (sizeBytes <= 0) {
    return { valid: false, error: 'Selected file appears to be empty.' };
  }
  if (sizeBytes > MAX_ORIGINAL_FILE_BYTES) {
    return {
      valid: false,
      error: 'Original file exceeds the 40 MB limit.',
    };
  }
  return { valid: true };
}

export function isValidImageFile(file: { type: string; name: string }): boolean {
  if (file.type && file.type.startsWith('image/')) {
    return true;
  }
  return /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i.test(file.name);
}

export function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 40) || 'item';
  return `${safePrefix}_${Date.now()}_${rand}`;
}

export function slugifyName(name: string): string {
  return (
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'album'
  );
}

export function buildPhotoStoragePaths(
  albumId: string,
  category: PhotoCategory,
  photoId: string,
  safeFileName: string
): { originalPath: string; thumbnailPath: string } {
  return {
    originalPath: `albums/${albumId}/${category}/originals/${photoId}_${safeFileName}`,
    thumbnailPath: `albums/${albumId}/${category}/thumbs/${photoId}.jpg`,
  };
}

export function formatFileSize(bytes?: number): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function getAlbumPhotoCounts(album: Album): AlbumPhotoCounts {
  if (album.photos.length > 0) {
    let digicam = 0;
    let phone = 0;
    for (const photo of album.photos) {
      if (photo.category === 'DIGICAM') digicam += 1;
      if (photo.category === 'PHONE') phone += 1;
    }
    return { digicam, phone, total: digicam + phone };
  }
  const digicam = album.digicamCount ?? 0;
  const phone = album.phoneCount ?? 0;
  return { digicam, phone, total: digicam + phone };
}

export function getPhotosByCategory(album: Album, category: PhotoCategory): PhotoItem[] {
  return album.photos.filter((photo) => photo.category === category);
}

export function createAlbumRecord(
  albums: Album[],
  name: string,
  coverUrl?: string,
  nowIso: string = new Date().toISOString(),
  published: boolean = true
): Album[] {
  const trimmed = name.trim();
  const album: Album = {
    id: generateId(slugifyName(trimmed)),
    name: trimmed,
    coverUrl: coverUrl?.trim() || DEFAULT_COVER_FALLBACK,
    published,
    digicamCount: 0,
    phoneCount: 0,
    createdAt: nowIso,
    updatedAt: nowIso,
    photos: [],
  };
  return [album, ...albums];
}

export function renameAlbumRecord(
  albums: Album[],
  albumId: string,
  newName: string,
  nowIso: string = new Date().toISOString()
): Album[] {
  const trimmed = newName.trim();
  return albums.map((album) =>
    album.id === albumId ? { ...album, name: trimmed, updatedAt: nowIso } : album
  );
}

export function setAlbumPublishedRecord(
  albums: Album[],
  albumId: string,
  published: boolean,
  nowIso: string = new Date().toISOString()
): Album[] {
  return albums.map((album) =>
    album.id === albumId
      ? {
          ...album,
          published,
          updatedAt: nowIso,
          photos: album.photos.map((photo) => ({ ...photo, published })),
        }
      : album
  );
}

export function updateAlbumCoverRecord(
  albums: Album[],
  albumId: string,
  coverUrl: string,
  nowIso: string = new Date().toISOString()
): Album[] {
  return albums.map((album) =>
    album.id === albumId ? { ...album, coverUrl, updatedAt: nowIso } : album
  );
}

export function deleteAlbumRecord(albums: Album[], albumId: string): Album[] {
  return albums.filter((album) => album.id !== albumId);
}

export function addPhotosToAlbumRecord(
  albums: Album[],
  albumId: string,
  newPhotos: PhotoItem[],
  nowIso: string = new Date().toISOString()
): Album[] {
  if (newPhotos.length === 0) return albums;
  return albums.map((album) => {
    if (album.id !== albumId) return album;
    const photos = [...newPhotos, ...album.photos];
    return {
      ...album,
      photos,
      digicamCount: photos.filter((p) => p.category === 'DIGICAM').length,
      phoneCount: photos.filter((p) => p.category === 'PHONE').length,
      updatedAt: nowIso,
    };
  });
}

export function deletePhotoFromAlbumRecord(
  albums: Album[],
  albumId: string,
  photoId: string,
  nowIso: string = new Date().toISOString()
): Album[] {
  return albums.map((album) => {
    if (album.id !== albumId) return album;
    const photos = album.photos.filter((photo) => photo.id !== photoId);
    return {
      ...album,
      photos,
      digicamCount: photos.filter((p) => p.category === 'DIGICAM').length,
      phoneCount: photos.filter((p) => p.category === 'PHONE').length,
      updatedAt: nowIso,
    };
  });
}

export function getNextPhotoIndex(currentIndex: number, total: number): number {
  if (total <= 0) return -1;
  return (currentIndex + 1) % total;
}

export function getPrevPhotoIndex(currentIndex: number, total: number): number {
  if (total <= 0) return -1;
  return (currentIndex - 1 + total) % total;
}

export function formatPhotoCounter(index: number, total: number): string {
  if (total <= 0 || index < 0) return '00 / 00';
  const current = String(index + 1).padStart(2, '0');
  const max = String(total).padStart(2, '0');
  return `${current} / ${max}`;
}

export function loadLocalArchive(): Album[] | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(ARCHIVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return (parsed as Album[]).map((album) => ({
      ...album,
      published: typeof album.published === 'boolean' ? album.published : true,
    }));
  } catch {
    return null;
  }
}

export function loadArchiveFromStorage(seedAlbums: Album[]): Album[] {
  return loadLocalArchive() ?? seedAlbums;
}

export function saveArchiveToStorage(albums: Album[]): { ok: boolean; error?: string } {
  if (typeof window === 'undefined') return { ok: true };
  try {
    window.localStorage.setItem(ARCHIVE_STORAGE_KEY, JSON.stringify(albums));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        'Browser storage is full for local preview. Sign in with Firebase to upload full-resolution originals directly to cloud storage.',
    };
  }
}
