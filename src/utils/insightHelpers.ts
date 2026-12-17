import { OFFICIAL_INSIGHT_INDEX } from '../data/insightIndex';
import { StudyEntry } from '../types';

export interface ResolvedInsightMeta {
  docid: string;
  matchedKey: string;
  isExact: boolean;
  wolUrl: string;
  searchUrl: string;
}

export function resolveInsightMeta(topic: string, entry?: StudyEntry): ResolvedInsightMeta {
  let docid = entry?.docid?.trim() || '';
  let matchedKey = topic;
  let isExact = Boolean(docid);

  if (!docid && OFFICIAL_INSIGHT_INDEX[topic]) {
    docid = OFFICIAL_INSIGHT_INDEX[topic];
    matchedKey = topic;
    isExact = true;
  }

  if (!docid) {
    const baseNoParen = topic.replace(/\s*\([^)]*\)\s*/g, '').trim();
    if (OFFICIAL_INSIGHT_INDEX[baseNoParen]) {
      docid = OFFICIAL_INSIGHT_INDEX[baseNoParen];
      matchedKey = baseNoParen;
    } else {
      const parts = topic.split(',').map((p) => p.trim()).filter(Boolean);
      for (const part of parts) {
        if (OFFICIAL_INSIGHT_INDEX[part]) {
          docid = OFFICIAL_INSIGHT_INDEX[part];
          matchedKey = part;
          break;
        }
        const partNoParen = part.replace(/\s*\([^)]*\)\s*/g, '').trim();
        if (OFFICIAL_INSIGHT_INDEX[partNoParen]) {
          docid = OFFICIAL_INSIGHT_INDEX[partNoParen];
          matchedKey = partNoParen;
          break;
        }
      }
    }
  }

  const normalizedDocId = docid
    ? docid.startsWith('1200') && docid.length >= 10
      ? docid
      : `1200${docid.padStart(6, '0')}`
    : '';

  const parSuffix = entry?.par?.trim() ? `#p=${encodeURIComponent(entry.par.trim())}` : '';
  const searchUrl = `https://wol.jw.org/ko/wol/s/r8/lp-ko?q=${encodeURIComponent(topic)}`;
  const wolUrl = normalizedDocId
    ? `https://wol.jw.org/ko/wol/d/r8/lp-ko/${normalizedDocId}${parSuffix}`
    : searchUrl;

  return {
    docid: normalizedDocId,
    matchedKey,
    isExact,
    wolUrl,
    searchUrl,
  };
}

export function buildWolScriptureUrl(ref: string): string {
  return `https://wol.jw.org/ko/wol/s/r8/lp-ko?q=${encodeURIComponent(ref)}`;
}

export function extractBibleBook(ref: string): string {
  const match = ref.trim().match(/^(.+?)\s+\d+(?::\d+)?/);
  return match ? match[1].trim() : ref.trim();
}

export function findScriptureText(
  ref: string,
  scriptures: Record<string, string>
): { text: string; matchedRef: string } | null {
  if (scriptures[ref]) {
    return { text: scriptures[ref], matchedRef: ref };
  }
  const book = extractBibleBook(ref);
  const chapterMatch = ref.match(/\s(\d+):/);
  if (chapterMatch) {
    const ch = chapterMatch[1];
    const prefix = `${book} ${ch}:`;
    const candidate = Object.keys(scriptures).find((k) => k.startsWith(prefix));
    if (candidate) {
      return { text: scriptures[candidate], matchedRef: candidate };
    }
  }
  return null;
}

export function getHighlightColorLabel(color: string): string {
  switch (color) {
    case 'yellow':
      return '노랑';
    case 'green':
      return '초록';
    case 'pink':
      return '분홍';
    case 'blue':
      return '하늘';
    default:
      return '표시';
  }
}

export function getHighlightBadgeBg(color: string): string {
  switch (color) {
    case 'yellow':
      return '#fef08a';
    case 'green':
      return '#bbf7d0';
    case 'pink':
      return '#fbcfe8';
    case 'blue':
      return '#bae6fd';
    default:
      return '#fef08a';
  }
}
