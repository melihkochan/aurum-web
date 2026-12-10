import type { WatchMediaType } from './types';

export interface MediaSearchHit {
  id: string;
  title: string;
  mediaType: WatchMediaType;
  year?: string;
  posterUrl?: string;
}

function toHttps(url?: string | null): string | undefined {
  if (!url) return undefined;
  return url.startsWith('http://') ? url.replace(/^http:\/\//i, 'https://') : url;
}

export async function searchMedia(
  query: string,
  typeFilter: 'all' | WatchMediaType = 'all',
): Promise<MediaSearchHit[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const encoded = encodeURIComponent(q);
  const hits: MediaSearchHit[] = [];
  const tasks: Promise<void>[] = [];

  if (typeFilter === 'all' || typeFilter === 'series') {
    tasks.push(
      fetch(`https://api.tvmaze.com/search/shows?q=${encoded}`)
        .then(async (res) => {
          if (!res.ok) return;
          const json = (await res.json()) as Array<{
            show?: { id?: number; name?: string; premiered?: string; image?: { medium?: string; original?: string } };
          }>;
          for (const row of (json ?? []).slice(0, 6)) {
            const name = row.show?.name?.trim();
            if (!name) continue;
            hits.push({
              id: `tv_${row.show?.id ?? name}`,
              title: name,
              mediaType: 'series',
              year: row.show?.premiered ? row.show.premiered.slice(0, 4) : undefined,
              posterUrl: toHttps(row.show?.image?.medium ?? row.show?.image?.original),
            });
          }
        })
        .catch(() => {}),
    );
  }

  if (typeFilter === 'all' || typeFilter === 'movie') {
    tasks.push(
      fetch(`https://itunes.apple.com/search?term=${encoded}&media=movie&country=tr&limit=6`)
        .then(async (res) => {
          if (!res.ok) return;
          const json = (await res.json()) as {
            results?: Array<{ trackId?: number; trackName?: string; releaseDate?: string; artworkUrl100?: string }>;
          };
          for (const row of json?.results ?? []) {
            const name = row.trackName?.trim();
            if (!name) continue;
            hits.push({
              id: `mv_${row.trackId ?? name}`,
              title: name,
              mediaType: 'movie',
              year: row.releaseDate ? row.releaseDate.slice(0, 4) : undefined,
              posterUrl: toHttps(row.artworkUrl100?.replace('100x100bb', '300x300bb')),
            });
          }
        })
        .catch(() => {}),
    );
  }

  await Promise.all(tasks);
  return hits;
}
