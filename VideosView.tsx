import { useEffect, useState } from 'react';
import { Play, X } from 'lucide-react';
import type { SiteSettings, VideoItem } from './archiveTypes';
import { parseVideoEmbed } from './siteContent';
import { ArchiveImage } from './ArchiveImage';
import { SittingBunny, SoftCloud, TulipDuo } from './BunnyDecor';

interface VideosViewProps {
  settings: SiteSettings;
  videos: VideoItem[];
  onBack: () => void;
  onOpenAdmin: () => void;
}

export function VideosView({
  settings,
  videos,
  onBack,
  onOpenAdmin,
}: VideosViewProps) {
  const [activeVideo, setActiveVideo] = useState<VideoItem | null>(null);

  useEffect(() => {
    if (!activeVideo) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setActiveVideo(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeVideo]);

  const activeEmbed = activeVideo ? parseVideoEmbed(activeVideo.videoUrl) : null;

  return (
    <main className="min-h-screen w-full px-5 sm:px-10 py-6 sm:py-8">
      <div className="max-w-5xl mx-auto">
        <div className="flex items-center justify-between gap-4 mb-5">
          <button
            type="button"
            onClick={onBack}
            className="bunny-pill-plain px-4 py-1.5 text-sm font-semibold"
          >
            ← back
          </button>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="bunny-pill-plain px-3.5 py-1 text-xs font-semibold text-[#7b65aa]"
          >
            admin
          </button>
        </div>

        {/* Cute pastel header banner matching Sketch 3 layout */}
        <header className="relative bunny-shell p-2.5 mb-10">
          <div className="bunny-inner relative px-6 sm:px-9 py-5 sm:py-6 overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-8">
            <SoftCloud className="w-28 h-14 absolute left-1/3 -top-2 opacity-65 pointer-events-none" />
            <div className="relative z-10 flex items-center gap-3">
              <TulipDuo className="w-10 h-9 shrink-0 -mb-1" />
              <h1 className="font-display text-4xl sm:text-[46px] font-semibold text-[#b45ec9] leading-none">
                {settings.videosLabel || 'videos'}
              </h1>
            </div>
            <p className="relative z-10 text-sm sm:text-[15px] font-semibold text-[#6c54a3] md:text-right max-w-xl leading-snug">
              {settings.videosSubtitle}
            </p>
          </div>
          <SittingBunny className="hidden sm:block w-14 h-14 absolute -bottom-5 -right-3 pointer-events-none" />
        </header>

        {videos.length === 0 ? (
          <div className="bunny-shell p-2.5 max-w-md mx-auto my-12">
            <div className="bunny-inner p-10 text-center">
              <SittingBunny className="w-16 h-16 mx-auto mb-2" />
              <p className="font-display text-lg text-[#b45ec9]">no videos yet</p>
              <p className="mt-1.5 text-sm font-semibold text-[#7e69ab]">
                add youtube or mp4 links from admin
              </p>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="mt-4 bunny-pill-solid px-5 py-2 text-sm font-semibold"
              >
                add one in admin
              </button>
            </div>
          </div>
        ) : (
          <section
            aria-label="Videos"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-9 sm:gap-y-10"
          >
            {videos.map((video) => {
              const embed = parseVideoEmbed(video.videoUrl);
              const thumb =
                video.thumbnailUrl ||
                (embed.kind === 'youtube' ? embed.thumbnailUrl : '');

              return (
                <article key={video.id}>
                  <button
                    type="button"
                    onClick={() => setActiveVideo(video)}
                    className="group w-full text-left block"
                    aria-label={`Play video ${video.title}`}
                  >
                    <div className="bunny-photo-shell aspect-square w-full">
                      <div className="bunny-photo-well relative w-full h-full flex items-center justify-center">
                        {thumb ? (
                          <ArchiveImage
                            src={thumb}
                            alt={video.title}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full bg-[#f6ecfc]" />
                        )}
                        <span
                          className="absolute inset-0 flex items-center justify-center bg-[#3d2b66]/10 group-hover:bg-[#3d2b66]/20 transition-colors"
                          aria-hidden="true"
                        >
                          <span className="w-12 h-12 rounded-full bg-[#fffaff] border-2 border-[#7d6dc4] shadow-[0_3px_0_rgba(125,109,196,0.45)] flex items-center justify-center">
                            <Play className="w-5 h-5 text-[#b45ec9] ml-0.5 fill-[#b45ec9]" />
                          </span>
                        </span>
                      </div>
                    </div>
                    <p className="mt-3 font-display text-lg font-medium text-[#5c498c] group-hover:text-[#b45ec9] transition-colors truncate px-1">
                      {video.title}
                    </p>
                  </button>
                </article>
              );
            })}
          </section>
        )}
      </div>

      {/* Simple full-screen video viewer modal */}
      {activeVideo && activeEmbed && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeVideo.title}
          className="fixed inset-0 z-50 bg-[#1a112b]/95 flex flex-col justify-between p-4 sm:p-6"
          onClick={() => setActiveVideo(null)}
        >
          <div
            className="flex items-center justify-between gap-4 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="font-display text-lg truncate">{activeVideo.title}</p>
            <button
              type="button"
              onClick={() => setActiveVideo(null)}
              aria-label="Close video"
              className="w-10 h-10 rounded-full border-2 border-[#cbb5f8] text-white hover:bg-[#cbb5f8] hover:text-[#3d2b66] flex items-center justify-center transition-colors shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div
            className="flex-1 flex items-center justify-center py-4 min-h-0"
            onClick={(e) => e.stopPropagation()}
          >
            {activeEmbed.kind === 'youtube' ? (
              <iframe
                src={`${activeEmbed.src}?autoplay=1`}
                title={activeVideo.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="w-full max-w-4xl aspect-video rounded-2xl border-2 border-[#cbb5f8] bg-black"
              />
            ) : activeEmbed.kind === 'direct' ? (
              <video
                src={activeEmbed.src}
                controls
                autoPlay
                playsInline
                className="max-w-full max-h-full rounded-2xl border-2 border-[#cbb5f8] bg-black"
              />
            ) : (
              <p className="text-white text-sm">This video link cannot be played directly.</p>
            )}
          </div>

          <div className="h-2" aria-hidden="true" />
        </div>
      )}
    </main>
  );
}
