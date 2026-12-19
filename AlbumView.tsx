import { Camera, Smartphone } from 'lucide-react';
import type { Album, PhotoCategory, PhotoItem } from './archiveTypes';
import { getAlbumPhotoCounts, getPhotosByCategory } from './archive';
import { ArchiveImage } from './ArchiveImage';
import { TulipDuo } from './BunnyDecor';

interface AlbumViewProps {
  album: Album;
  activeCategory: PhotoCategory;
  onCategoryChange: (category: PhotoCategory) => void;
  onBack: () => void;
  onOpenPhoto: (photos: PhotoItem[], index: number) => void;
}

export function AlbumView({
  album,
  activeCategory,
  onCategoryChange,
  onBack,
  onOpenPhoto,
}: AlbumViewProps) {
  const counts = getAlbumPhotoCounts(album);
  const categoryPhotos = getPhotosByCategory(album, activeCategory);

  return (
    <main className="min-h-screen w-full px-5 sm:px-10 py-6 sm:py-8">
      <div className="max-w-5xl mx-auto">
        <div className="mb-5">
          <button
            type="button"
            onClick={onBack}
            className="bunny-pill-plain px-4 py-1.5 text-sm font-semibold"
          >
            ← back
          </button>
        </div>

        {/* Cover + Album name in soft lavender shell */}
        <section className="bunny-shell p-2.5 mb-8">
          <div className="bunny-inner p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-7">
            <div className="bunny-photo-well w-32 h-32 sm:w-40 sm:h-40 shrink-0">
              <ArchiveImage
                src={album.coverUrl}
                alt={album.name}
                loading="eager"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#b45ec9] leading-tight">
                {album.name}
              </h1>
              <p className="mt-1.5 text-sm font-semibold text-[#7a64a6] tabular-nums">
                {counts.digicam} digicam · {counts.phone} phone
              </p>
            </div>
            <TulipDuo className="hidden sm:block w-12 h-11 shrink-0 self-end" />
          </div>
        </section>

        {/* Exactly two distinct pastel tabs: DIGICAM and PHONE */}
        <section>
          <div
            role="tablist"
            aria-label="Photo categories"
            className="flex flex-wrap items-center gap-3 mb-7"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'DIGICAM'}
              onClick={() => onCategoryChange('DIGICAM')}
              className={`bunny-tab px-5 py-2 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                activeCategory === 'DIGICAM'
                  ? 'bunny-pill-solid'
                  : 'bunny-pill-plain text-[#6a569e]'
              }`}
            >
              <Camera className="w-4 h-4" aria-hidden="true" />
              <span>DIGICAM ({counts.digicam})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'PHONE'}
              onClick={() => onCategoryChange('PHONE')}
              className={`bunny-tab px-5 py-2 text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 ${
                activeCategory === 'PHONE'
                  ? 'bunny-pill-solid'
                  : 'bunny-pill-plain text-[#6a569e]'
              }`}
            >
              <Smartphone className="w-4 h-4" aria-hidden="true" />
              <span>PHONE ({counts.phone})</span>
            </button>
          </div>

          {categoryPhotos.length === 0 ? (
            <div className="bunny-shell p-2.5 max-w-md mx-auto my-10">
              <div className="bunny-inner p-10 text-center">
                <p className="font-display text-lg text-[#b45ec9]">
                  no {activeCategory.toLowerCase()} photos yet
                </p>
              </div>
            </div>
          ) : (
            <div
              role="tabpanel"
              aria-label={`${activeCategory} gallery`}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-8"
            >
              {categoryPhotos.map((photo, index) => (
                <figure key={photo.id} className="m-0">
                  <button
                    type="button"
                    onClick={() => onOpenPhoto(categoryPhotos, index)}
                    className="group w-full text-left block"
                    aria-label={`View photograph ${photo.title}`}
                  >
                    <div className="bunny-photo-shell aspect-square w-full">
                      <div className="bunny-photo-well w-full h-full">
                        <ArchiveImage
                          src={photo.thumbnailUrl}
                          alt={photo.title}
                          loading={index < 3 ? 'eager' : 'lazy'}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>
                    <figcaption className="mt-2.5 text-sm font-semibold text-[#5c498c] group-hover:text-[#b45ec9] transition-colors truncate px-1">
                      {photo.title}
                    </figcaption>
                  </button>
                </figure>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
