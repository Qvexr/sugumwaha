import type { SiteSettings } from './archiveTypes';
import { parseMusicEmbed } from './siteContent';
import { LavenderCarrot } from './BunnyDecor';

interface MusicPlayerBoxProps {
  settings: SiteSettings;
  onOpenAdmin: () => void;
}

export function MusicPlayerBox({ settings, onOpenAdmin }: MusicPlayerBoxProps) {
  const embed = parseMusicEmbed(settings.musicUrl);

  return (
    <div className="bunny-music-shell w-full max-w-[330px] relative">
      <div className="bunny-music-inner p-4 pb-5 relative overflow-hidden">
        <div className="flex items-start justify-between gap-2">
          <p className="font-display text-[17px] leading-snug text-[#6c54a3] whitespace-pre-line pr-8">
            {settings.musicLabel || 'music player playing our playlist'}
          </p>
          <LavenderCarrot className="w-11 h-9 shrink-0 -mt-1 -mr-1 pointer-events-none" />
        </div>

        {embed.kind === 'iframe' && (
          <div className="mt-3 rounded-xl overflow-hidden border-2 border-[#7d6dc4] bg-white">
            <iframe
              src={embed.src}
              title={embed.title}
              width="100%"
              height={embed.height}
              allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
              loading="lazy"
              className="block w-full border-0"
            />
          </div>
        )}

        {embed.kind === 'audio' && (
          <div className="mt-3">
            <audio controls preload="none" src={embed.src} className="w-full h-9">
              Your browser does not support audio playback.
            </audio>
          </div>
        )}

        {embed.kind === 'none' && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className="mt-2.5 text-xs font-bold text-[#8a6fb8] underline decoration-dotted underline-offset-4 hover:text-[#b96ad6]"
          >
            add playlist link in admin
          </button>
        )}
      </div>
    </div>
  );
}
