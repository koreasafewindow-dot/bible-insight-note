export type SectionTuple = [string, string, string[]];

export interface StudyEntry {
  day: number;
  docid: string;
  par: string;
  map: string;
  sections: SectionTuple[];
}

export interface StudyDatabase {
  studies: Record<string, StudyEntry>;
  scriptures: Record<string, string>;
}

export type HighlightColor = 'yellow' | 'green' | 'pink' | 'blue';

export interface HighlightItem {
  id: string;
  text: string;
  color: HighlightColor;
  source: 'study' | 'scripture';
  ref?: string;
  createdAt: number;
}

export interface UserState {
  memos: Record<string, string>;
  favorites: Record<string, boolean>;
  done: Record<string, boolean>;
  highlights: Record<string, HighlightItem[]>;
}

export type FontSizeOption = 'sm' | 'md' | 'lg' | 'xl';
export type ThemeMode = 'light' | 'dark';
export type ListMode = 'day' | 'alpha';
export type FilterType = 'all' | 'fav' | 'done' | 'memo';
export type RightTab = 'insight' | 'legacy';
