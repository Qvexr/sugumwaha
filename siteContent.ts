import type { SiteSettings, VideoItem } from './archiveTypes';

export const SITE_SETTINGS_KEY = 'sugumwah_site_settings_v1';
export const VIDEOS_STORAGE_KEY = 'sugumwah_videos_v1';

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  homeTitle: 'Our own little museum :>',
  photosLabel: 'photos',
  photosCoverUrl: '/cover_monsoon_goa_1797699900321.jpg',
  photosSubtitle: 'cute little 2d representation for the love that spreads across multiple dimensions',
  videosLabel: 'videos',
  videosCoverUrl: '/cover_kyoto_quiet_1797699900479.jpg',
  videosSubtitle: 'the frames cant keep up with how fast my heart beats when i think of you',
  musicLabel: 'music player playing our playlist',
  musicUrl: '',
};

export const DEFAULT_VIDEOS: VideoItem[] = [];

export function loadSiteSettings(): SiteSettings {
  if (typeof window === 'undefined') return DEFAULT_SITE_SETTINGS;
  try {
    const raw = window.localStorage.getItem(SITE_SETTINGS_KEY);
    if (!raw) return DEFAULT_SITE_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<SiteSettings>;
    return {
      homeTitle: typeof parsed.homeTitle === 'string' ? parsed.homeTitle : DEFAULT_SITE_SETTINGS.homeTitle,
      photosLabel: typeof parsed.photosLabel === 'string' ? parsed.photosLabel : DEFAULT_SITE_SETTINGS.photosLabel,
      photosCoverUrl: typeof parsed.photosCoverUrl === 'string' ? parsed.photosCoverUrl : DEFAULT_SITE_SETTINGS.photosCoverUrl,
      photosSubtitle: typeof parsed.photosSubtitle === 'string' ? parsed.photosSubtitle : DEFAULT_SITE_SETTINGS.photosSubtitle,
      videosLabel: typeof parsed.videosLabel === 'string' ? parsed.videosLabel : DEFAULT_SITE_SETTINGS.videosLabel,
      videosCoverUrl: typeof parsed.videosCoverUrl === 'string' ? parsed.videosCoverUrl : DEFAULT_SITE_SETTINGS.videosCoverUrl,
      videosSubtitle: typeof parsed.videosSubtitle === 'string' ? parsed.videosSubtitle : DEFAULT_SITE_SETTINGS.videosSubtitle,
      musicLabel: typeof parsed.musicLabel === 'string' ? parsed.musicLabel : DEFAULT_SITE_SETTINGS.musicLabel,
      musicUrl: typeof parsed.musicUrl === 'string' ? parsed.musicUrl : DEFAULT_SITE_SETTINGS.musicUrl,
    };
  } catch {
    return DEFAULT_SITE_SETTINGS;
  }
}

export function saveSiteSettings(settings: SiteSettings): { ok: boolean; error?: string } {
  if (typeof window === 'undefined') return { ok: true };
  try {
    window.localStorage.setItem(SITE_SETTINGS_KEY, JSON.stringify(settings));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not save settings in browser storage (image may be too large).' };
  }
}

export function loadVideos(): VideoItem[] {
  if (typeof window === 'undefined') return DEFAULT_VIDEOS;
  try {
    const raw = window.localStorage.getItem(VIDEOS_STORAGE_KEY);
    if (!raw) return DEFAULT_VIDEOS;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return DEFAULT_VIDEOS;
    return parsed as VideoItem[];
  } catch {
    return DEFAULT_VIDEOS;
  }
}

export function saveVideos(videos: VideoItem[]): { ok: boolean; error?: string } {
  if (typeof window === 'undefined') return { ok: true };
  try {
    window.localStorage.setItem(VIDEOS_STORAGE_KEY, JSON.stringify(videos));
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not save videos in browser storage (try pasting a link instead of a large file).' };
  }
}

export type MusicEmbed =
  | { kind: 'none' }
  | { kind: 'iframe'; src: string; title: string; height: number }
  | { kind: 'audio'; src: string };

/** Convert a Spotify, YouTube, SoundCloud, or direct audio URL into a safe embed. */
export function parseMusicEmbed(rawUrl: string): MusicEmbed {
  const url = rawUrl.trim();
  if (!url) return { kind: 'none' };

  // Spotify playlist / album / track / artist
  const spotifyMatch = url.match(
    /^https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(playlist|album|track|episode|show)\/([a-zA-Z0-9]+)/i
  );
  if (spotifyMatch) {
    const [, type, id] = spotifyMatch;
    return {
      kind: 'iframe',
      src: `https://open.spotify.com/embed/${type}/${id}?utm_source=generator`,
      title: 'Spotify playlist player',
      height: type === 'track' ? 80 : 152,
    };
  }

  // YouTube playlist or video
  const ytListMatch = url.match(/[?&]list=([a-zA-Z0-9_-]+)/);
  if (url.includes('youtube.com') || url.includes('youtu.be')) {
    if (ytListMatch) {
      return {
        kind: 'iframe',
        src: `https://www.youtube.com/embed/videoseries?list=${ytListMatch[1]}`,
        title: 'YouTube playlist player',
        height: 180,
      };
    }
    const ytId = extractYouTubeId(url);
    if (ytId) {
      return {
        kind: 'iframe',
        src: `https://www.youtube.com/embed/${ytId}`,
        title: 'YouTube music player',
        height: 180,
      };
    }
  }

  // SoundCloud URL
  if (/^https?:\/\/(m\.)?soundcloud\.com\//i.test(url)) {
    return {
      kind: 'iframe',
      src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&color=%23111111&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`,
      title: 'SoundCloud player',
      height: 120,
    };
  }

  // Direct audio file (.mp3, .wav, .ogg, .m4a)
  if (/^https?:\/\//i.test(url) && /\.(mp3|wav|ogg|m4a)(\?.*)?$/i.test(url)) {
    return { kind: 'audio', src: url };
  }

  return { kind: 'none' };
}

export type VideoEmbed =
  | { kind: 'youtube'; src: string; thumbnailUrl: string }
  | { kind: 'direct'; src: string }
  | { kind: 'none' };

export function extractYouTubeId(url: string): string | null {
  const shortMatch = url.match(/youtu\.be\/([a-zA-Z0-9_-]{6,})/i);
  if (shortMatch) return shortMatch[1];
  const watchMatch = url.match(/[?&]v=([a-zA-Z0-9_-]{6,})/i);
  if (watchMatch) return watchMatch[1];
  const shortsMatch = url.match(/youtube\.com\/shorts\/([a-zA-Z0-9_-]{6,})/i);
  if (shortsMatch) return shortsMatch[1];
  const embedMatch = url.match(/youtube\.com\/embed\/([a-zA-Z0-9_-]{6,})/i);
  if (embedMatch) return embedMatch[1];
  return null;
}

export function parseVideoEmbed(rawUrl: string): VideoEmbed {
  const url = rawUrl.trim();
  if (!url) return { kind: 'none' };

  const ytId = extractYouTubeId(url);
  if (ytId) {
    return {
      kind: 'youtube',
      src: `https://www.youtube.com/embed/${ytId}`,
      thumbnailUrl: `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`,
    };
  }

  if (/^(https?:\/\/|data:video\/)/i.test(url)) {
    return { kind: 'direct', src: url };
  }

  return { kind: 'none' };
}

export function isValidSafeUrlOrData(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  return /^(https?:\/\/|\/|data:image\/)/i.test(trimmed);
}
