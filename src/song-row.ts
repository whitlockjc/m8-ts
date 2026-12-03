import type { M8File } from '../generated/model';
import { catalogs as c, enumValue } from './values';
type Song = Extract<M8File, {kind: 'song'}>;
type ModernSong = Extract<Song, {schemaVersion: '6.6.2'}>;
/** Bookmark state is independent of chain assignment and theme rendering. */
export function createSongRow(raw: Song['data']['rows'][number],
  bookmark: Song['data']['bookmarks'][number],
  color: ModernSong['data']['rowBookmarkColors'][number] | null) {
  return {
    tracks: raw.tracks.map(chain => chain === 0xff ? null : chain) as readonly (number | null)[],
    bookmarks: {
      trackMask: bookmark.trackMask,
      tracks: Array.from({length: 8}, (_, index) => (bookmark.trackMask & (1 << index)) !== 0) as readonly boolean[],
      raw: bookmark,
    } as const,
    bookmarkColor: color === null ? null : enumValue(c.song_6_6_2_row_bookmark_color_value, color.color),
    raw,
  } as const;
}
/** Internal parsed-record adapter type.
 * @internal
 */
export interface SongRowView extends ReturnType<typeof createSongRow> {}
