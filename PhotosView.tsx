import type { Album, SiteSettings } from './archiveTypes';
import { ArchiveImage } from './ArchiveImage';
import { SittingBunny, SoftCloud, TulipDuo } from './BunnyDecor';

interface PhotosViewProps {
  settings: SiteSettings;
  albums: Album[];
  onBack: () => void;
  onOpenAlbum: (albumId: string) => void;
  onOpenAdmin: () => void;
}

export function PhotosView({
  settings,
  albums,
  onBack,
  onOpenAlbum,
  onOpenAdmin,
}: PhotosViewProps) {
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

        {/* Cute pastel header banner matching Sketch 2 layout */}
        <header className="relative bunny-shell p-2.5 mb-10">
          <div className="bunny-inner relative px-6 sm:px-9 py-5 sm:py-6 overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-3 md:gap-8">
            <SoftCloud className="w-28 h-14 absolute left-1/3 -top-2 opacity-65 pointer-events-none" />
            <div className="relative z-10 flex items-center gap-3">
              <TulipDuo className="w-10 h-9 shrink-0 -mb-1" />
              <h1 className="font-display text-4xl sm:text-[46px] font-semibold text-[#b45ec9] leading-none">
                {settings.photosLabel || 'photos'}
              </h1>
            </div>
            <p className="relative z-10 text-sm sm:text-[15px] font-semibold text-[#6c54a3] md:text-right max-w-xl leading-snug">
              {settings.photosSubtitle}
            </p>
          </div>
          <SittingBunny className="hidden sm:block w-14 h-14 absolute -bottom-5 -right-3 pointer-events-none" />
        </header>

        {albums.length === 0 ? (
          <div className="bunny-shell p-2.5 max-w-md mx-auto my-12">
            <div className="bunny-inner p-10 text-center">
              <p className="font-display text-lg text-[#b45ec9]">no albums yet</p>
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
            aria-label="Albums"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-9 sm:gap-y-10"
          >
            {albums.map((album) => (
              <article key={album.id}>
                <button
                  type="button"
                  onClick={() => onOpenAlbum(album.id)}
                  className="group w-full text-left block"
                  aria-label={`Open album ${album.name}`}
                >
                  <div className="bunny-photo-shell aspect-square w-full">
                    <div className="bunny-photo-well w-full h-full">
                      <ArchiveImage
                        src={album.coverUrl}
                        alt={album.name}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                  <p className="mt-3 font-display text-lg font-medium text-[#5c498c] group-hover:text-[#b45ec9] transition-colors truncate px-1">
                    {album.name}
                  </p>
                </button>
              </article>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
