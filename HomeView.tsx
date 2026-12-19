import type { SiteSettings } from './archiveTypes';
import { ArchiveImage } from './ArchiveImage';
import { PeekingBunny, SittingBunny, SoftCloud, TulipDuo } from './BunnyDecor';
import { MusicPlayerBox } from './MusicPlayerBox';

interface HomeViewProps {
  settings: SiteSettings;
  onOpenPhotos: () => void;
  onOpenVideos: () => void;
  onOpenAdmin: () => void;
}

export function HomeView({
  settings,
  onOpenPhotos,
  onOpenVideos,
  onOpenAdmin,
}: HomeViewProps) {
  return (
    <main className="min-h-screen w-full px-5 sm:px-10 py-6 sm:py-9 flex flex-col justify-between">
      {/* Centered cloud-lavender title banner (matches Sketch 1 top title) */}
      <div className="w-full max-w-5xl mx-auto flex justify-center pt-1 pb-8 sm:pb-10">
        <div className="relative bunny-title-card px-8 sm:px-12 py-4 sm:py-5 overflow-hidden text-center max-w-full">
          <SoftCloud className="w-24 h-12 absolute -left-4 top-2 pointer-events-none" />
          <SoftCloud className="w-24 h-12 absolute -right-4 top-2 pointer-events-none" />
          <h1 className="relative z-10 font-display text-2xl sm:text-[32px] font-semibold text-[#b45ec9] leading-tight">
            {settings.homeTitle || 'Our own little museum :>'}
          </h1>
        </div>
      </div>

      {/* Main layout: stacked photos & videos frames on left, music player on bottom right */}
      <div className="w-full max-w-5xl mx-auto flex-1 flex flex-col lg:flex-row lg:items-end justify-between gap-12 lg:gap-8">
        <div className="flex flex-col gap-7 sm:gap-8">
          {/* Photos entry */}
          <button
            type="button"
            onClick={onOpenPhotos}
            className="group flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-7 text-left self-start"
            aria-label={`Open ${settings.photosLabel || 'photos'}`}
          >
            <div className="relative">
              <div className="bunny-photo-shell w-[188px] h-[188px] sm:w-[228px] sm:h-[228px] shrink-0">
                <div className="bunny-photo-well w-full h-full">
                  {settings.photosCoverUrl ? (
                    <ArchiveImage
                      src={settings.photosCoverUrl}
                      alt={settings.photosLabel || 'photos'}
                      loading="eager"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#f8f0fc]" />
                  )}
                </div>
              </div>
              <SittingBunny className="w-16 h-16 absolute -bottom-3 -right-4 sm:right-auto sm:-left-5 pointer-events-none drop-shadow-sm" />
            </div>

            <div className="relative inline-flex items-center pt-5 sm:pt-0">
              <PeekingBunny className="w-12 h-11 absolute -top-4 sm:-top-8 left-3 pointer-events-none z-10" />
              <span className="bunny-pill relative z-0 px-7 sm:px-9 py-2.5 text-xl sm:text-[24px] font-semibold tracking-wide inline-block">
                {settings.photosLabel || 'photos'}
              </span>
            </div>
          </button>

          {/* Videos entry */}
          <button
            type="button"
            onClick={onOpenVideos}
            className="group flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-7 text-left self-start"
            aria-label={`Open ${settings.videosLabel || 'videos'}`}
          >
            <div className="relative">
              <div className="bunny-photo-shell w-[188px] h-[188px] sm:w-[228px] sm:h-[228px] shrink-0">
                <div className="bunny-photo-well w-full h-full">
                  {settings.videosCoverUrl ? (
                    <ArchiveImage
                      src={settings.videosCoverUrl}
                      alt={settings.videosLabel || 'videos'}
                      loading="eager"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-[#f8f0fc]" />
                  )}
                </div>
              </div>
              <TulipDuo className="w-12 h-11 absolute -bottom-2 -right-3 pointer-events-none" />
            </div>

            <span className="bunny-pill px-7 sm:px-9 py-2.5 text-xl sm:text-[24px] font-semibold tracking-wide inline-block self-start sm:self-center">
              {settings.videosLabel || 'videos'}
            </span>
          </button>
        </div>

        {/* Bottom right: lavender music player box */}
        <div className="w-full lg:w-auto flex lg:justify-end pt-2 lg:pb-2">
          <MusicPlayerBox settings={settings} onOpenAdmin={onOpenAdmin} />
        </div>
      </div>

      {/* Tiny quiet admin link tucked at bottom-left */}
      <div className="w-full max-w-5xl mx-auto pt-10 flex items-center justify-start">
        <button
          type="button"
          onClick={onOpenAdmin}
          className="bunny-pill-plain px-3.5 py-1 text-xs font-semibold text-[#7b65aa]"
        >
          admin
        </button>
      </div>
    </main>
  );
}
