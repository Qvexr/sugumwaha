import assert from 'node:assert/strict';
import test from 'node:test';
import { extractYouTubeId, parseMusicEmbed, parseVideoEmbed } from './siteContent.ts';

test('parseMusicEmbed parses Spotify playlist, album, and track URLs', () => {
  const pl = parseMusicEmbed('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M?si=abc');
  assert.equal(pl.kind, 'iframe');
  assert.equal(pl.src, 'https://open.spotify.com/embed/playlist/37i9dQZF1DXcBWIGoYBM5M?utm_source=generator');

  const tr = parseMusicEmbed('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC');
  assert.equal(tr.kind, 'iframe');
  assert.equal(tr.height, 80);
});

test('parseMusicEmbed parses YouTube playlist, SoundCloud, direct mp3, and rejects invalid', () => {
  const yt = parseMusicEmbed('https://www.youtube.com/playlist?list=PL1234567890');
  assert.equal(yt.kind, 'iframe');
  assert.equal(yt.src, 'https://www.youtube.com/embed/videoseries?list=PL1234567890');

  const sc = parseMusicEmbed('https://soundcloud.com/artist/track-name');
  assert.equal(sc.kind, 'iframe');

  const mp3 = parseMusicEmbed('https://example.com/song.mp3');
  assert.equal(mp3.kind, 'audio');

  assert.equal(parseMusicEmbed('javascript:alert(1)').kind, 'none');
  assert.equal(parseMusicEmbed('').kind, 'none');
});

test('parseVideoEmbed handles YouTube variants and direct video links safely', () => {
  assert.equal(extractYouTubeId('https://youtu.be/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=12'), 'dQw4w9WgXcQ');
  assert.equal(extractYouTubeId('https://www.youtube.com/shorts/dQw4w9WgXcQ'), 'dQw4w9WgXcQ');

  const yt = parseVideoEmbed('https://youtu.be/dQw4w9WgXcQ');
  assert.equal(yt.kind, 'youtube');
  assert.equal(yt.src, 'https://www.youtube.com/embed/dQw4w9WgXcQ');

  const mp4 = parseVideoEmbed('https://example.com/clip.mp4');
  assert.equal(mp4.kind, 'direct');

  assert.equal(parseVideoEmbed('javascript:alert(1)').kind, 'none');
});
