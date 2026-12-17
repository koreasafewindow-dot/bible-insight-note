import React from 'react';
import { InsightViewer } from './components/InsightViewer';
import { MergeBackupModal } from './components/MergeBackupModal';
import { ReviewModal } from './components/ReviewModal';
import { RichTextRenderer } from './components/RichTextRenderer';
import { MAP_DATA } from './data/maps';
import { DEFAULT_SCRIPTURES } from './data/scriptures';
import { DEFAULT_STUDIES } from './data/studies';
import {
  FilterType,
  FontSizeOption,
  HighlightColor,
  HighlightItem,
  ListMode,
  RightTab,
  StudyDatabase,
  ThemeMode,
  UserState,
} from './types';
import {
  buildWolScriptureUrl,
  extractBibleBook,
  findScriptureText,
  getHighlightBadgeBg,
  getHighlightColorLabel,
  resolveInsightMeta,
} from './utils/insightHelpers';

const STORAGE_DB_KEY = 'insight_study_db_v2';
const STORAGE_USER_KEY = 'insight_study_user_v2';
const STORAGE_PREFS_KEY = 'insight_study_prefs_v2';

interface PrefsState {
  theme: ThemeMode;
  fontSize: FontSizeOption;
  hideLeft: boolean;
  hideRight: boolean;
}

const DEFAULT_USER_STATE: UserState = {
  memos: {},
  favorites: {},
  done: {},
  highlights: {},
};

const DEFAULT_PREFS: PrefsState = {
  theme: 'light',
  fontSize: 'md',
  hideLeft: false,
  hideRight: false,
};

function loadInitialDb(): StudyDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        studies: { ...DEFAULT_STUDIES, ...(parsed.studies || {}) },
        scriptures: { ...DEFAULT_SCRIPTURES, ...(parsed.scriptures || {}) },
      };
    }
  } catch {
    // ignore storage errors
  }
  return {
    studies: DEFAULT_STUDIES,
    scriptures: DEFAULT_SCRIPTURES,
  };
}

function loadInitialUserState(): UserState {
  try {
    const raw = localStorage.getItem(STORAGE_USER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        memos: parsed.memos || {},
        favorites: parsed.favorites || {},
        done: parsed.done || {},
        highlights: parsed.highlights || {},
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_USER_STATE;
}

function loadInitialPrefs(): PrefsState {
  try {
    const raw = localStorage.getItem(STORAGE_PREFS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_PREFS, ...parsed };
    }
  } catch {
    // ignore
  }
  return DEFAULT_PREFS;
}

export default function App() {
  const [db, setDb] = React.useState<StudyDatabase>(loadInitialDb);
  const [userState, setUserState] = React.useState<UserState>(loadInitialUserState);
  const [prefs, setPrefs] = React.useState<PrefsState>(loadInitialPrefs);

  const allTopics = React.useMemo(() => Object.keys(db.studies), [db.studies]);

  const [currentTopic, setCurrentTopic] = React.useState<string>(() => allTopics[0] || '');
  const [dayFilter, setDayFilter] = React.useState<string>('all');
  const [searchQuery, setSearchQuery] = React.useState<string>('');
  const [listMode, setListMode] = React.useState<ListMode>('day');
  const [statusFilter, setStatusFilter] = React.useState<FilterType>('all');
  const [rightTab, setRightTab] = React.useState<RightTab>('insight');

  const [selectedScripture, setSelectedScripture] = React.useState<string | null>(null);
  const [showContextVerses, setShowContextVerses] = React.useState<boolean>(false);
  const [memoSavedText, setMemoSavedText] = React.useState<string>('');
  const [clearConfirmArmed, setClearConfirmArmed] = React.useState<boolean>(false);

  const [isReviewOpen, setIsReviewOpen] = React.useState<boolean>(false);
  const [isMergeOpen, setIsMergeOpen] = React.useState<boolean>(false);

  const [hlToolbar, setHlToolbar] = React.useState<{
    visible: boolean;
    x: number;
    y: number;
    text: string;
    source: 'study' | 'scripture';
  }>({
    visible: false,
    x: 0,
    y: 0,
    text: '',
    source: 'study',
  });

  const studyPaneRef = React.useRef<HTMLElement | null>(null);
  const rightPaneRef = React.useRef<HTMLElement | null>(null);

  // Persist state to localStorage
  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_DB_KEY, JSON.stringify(db));
    } catch {
      // ignore quota errors
    }
  }, [db]);

  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(userState));
    } catch {
      // ignore
    }
  }, [userState]);

  React.useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore
    }
    document.documentElement.setAttribute('data-theme', prefs.theme);
    document.documentElement.setAttribute('data-font', prefs.fontSize);
  }, [prefs]);

  // Day options
  const availableDays = React.useMemo(() => {
    const daySet = new Set<number>();
    Object.values(db.studies).forEach((s) => daySet.add(s.day));
    return Array.from(daySet).sort((a, b) => a - b);
  }, [db.studies]);

  // Filtered topics
  const filteredTopics = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTopics.filter((topic) => {
      const entry = db.studies[topic];
      if (!entry) return false;
      if (dayFilter !== 'all' && String(entry.day) !== dayFilter) return false;

      if (statusFilter === 'fav' && !userState.favorites[topic]) return false;
      if (statusFilter === 'done' && !userState.done[topic]) return false;
      if (statusFilter === 'memo' && !(userState.memos[topic] || '').trim()) return false;

      if (q) {
        const inTitle = topic.toLowerCase().includes(q);
        const inBody = entry.sections.some(
          ([title, body, refs]) =>
            title.toLowerCase().includes(q) ||
            body.toLowerCase().includes(q) ||
            refs.some((r) => r.toLowerCase().includes(q))
        );
        const inMemo = (userState.memos[topic] || '').toLowerCase().includes(q);
        if (!inTitle && !inBody && !inMemo) return false;
      }
      return true;
    });
  }, [allTopics, db.studies, dayFilter, statusFilter, searchQuery, userState]);

  // Group topics by day or Korean alphabetical initial
  const groupedTopics = React.useMemo(() => {
    if (listMode === 'day') {
      const map = new Map<number, string[]>();
      for (const topic of filteredTopics) {
        const day = db.studies[topic].day;
        if (!map.has(day)) map.set(day, []);
        map.get(day)!.push(topic);
      }
      return Array.from(map.entries())
        .sort((a, b) => a[0] - b[0])
        .map(([day, items]) => ({
          label: `Day ${day} (${items.length})`,
          items,
        }));
    } else {
      const sorted = [...filteredTopics].sort((a, b) => a.localeCompare(b, 'ko'));
      return [
        {
          label: `가나다 순 전체 (${sorted.length})`,
          items: sorted,
        },
      ];
    }
  }, [filteredTopics, listMode, db.studies]);

  const currentStudy = db.studies[currentTopic] || db.studies[allTopics[0]];
  const currentHighlights = userState.highlights[currentTopic] || [];
  const currentMemo = userState.memos[currentTopic] || '';

  // Progress metrics
  const doneCount = allTopics.filter((t) => userState.done[t]).length;
  const progressPct = allTopics.length > 0 ? Math.round((doneCount / allTopics.length) * 100) : 0;

  const switchRightTab = React.useCallback((tab: RightTab) => {
    setRightTab(tab);
  }, []);

  const selectTopic = React.useCallback(
    (topic: string) => {
      if (!db.studies[topic]) return;
      setCurrentTopic(topic);
      setSelectedScripture(null);
      setShowContextVerses(false);
      setClearConfirmArmed(false);
      setHlToolbar((prev) => ({ ...prev, visible: false }));
      switchRightTab('insight');
      if (studyPaneRef.current) studyPaneRef.current.scrollTop = 0;
      if (rightPaneRef.current) rightPaneRef.current.scrollTop = 0;
    },
    [db.studies, switchRightTab]
  );

  const showScripture = React.useCallback(
    (ref: string) => {
      setSelectedScripture(ref);
      setPrefs((prev) => (prev.hideRight ? { ...prev, hideRight: false } : prev));
      switchRightTab('legacy');
      if (rightPaneRef.current) rightPaneRef.current.scrollTop = 0;
    },
    [switchRightTab]
  );

  // Text selection listener for floating highlighter toolbar
  React.useEffect(() => {
    const handleMouseUp = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed) {
        setHlToolbar((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }
      const rawText = sel.toString().trim();
      if (rawText.length < 2) {
        setHlToolbar((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }

      const anchorNode = sel.anchorNode;
      const anchorEl =
        anchorNode?.nodeType === Node.TEXT_NODE
          ? anchorNode.parentElement
          : (anchorNode as HTMLElement | null);

      const inStudy = Boolean(anchorEl?.closest('.section-body'));
      const inScripture = Boolean(anchorEl?.closest('#scriptureBox'));

      if (!inStudy && !inScripture) {
        setHlToolbar((prev) => (prev.visible ? { ...prev, visible: false } : prev));
        return;
      }

      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      setHlToolbar({
        visible: true,
        x: Math.min(Math.max(rect.left + rect.width / 2, 110), window.innerWidth - 110),
        y: Math.max(rect.top - 46, 56),
        text: rawText,
        source: inScripture ? 'scripture' : 'study',
      });
    };

    document.addEventListener('mouseup', handleMouseUp);
    return () => document.removeEventListener('mouseup', handleMouseUp);
  }, []);

  const applyHighlight = (color: HighlightColor) => {
    if (!hlToolbar.text || !currentTopic) return;
    const newItem: HighlightItem = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      text: hlToolbar.text,
      color,
      source: hlToolbar.source,
      ref: hlToolbar.source === 'scripture' ? selectedScripture || undefined : undefined,
      createdAt: Date.now(),
    };

    setUserState((prev) => {
      const existing = prev.highlights[currentTopic] || [];
      // Replace if exact same text exists
      const filtered = existing.filter((h) => h.text !== newItem.text);
      return {
        ...prev,
        highlights: {
          ...prev.highlights,
          [currentTopic]: [...filtered, newItem],
        },
      };
    });

    window.getSelection()?.removeAllRanges();
    setHlToolbar((prev) => ({ ...prev, visible: false }));
  };

  const removeHighlight = (hlId: string) => {
    setUserState((prev) => {
      const existing = prev.highlights[currentTopic] || [];
      return {
        ...prev,
        highlights: {
          ...prev.highlights,
          [currentTopic]: existing.filter((h) => h.id !== hlId),
        },
      };
    });
  };

  const clearTopicHighlights = () => {
    if (currentHighlights.length === 0) return;
    if (!clearConfirmArmed) {
      setClearConfirmArmed(true);
      setTimeout(() => setClearConfirmArmed(false), 3000);
      return;
    }
    setUserState((prev) => ({
      ...prev,
      highlights: {
        ...prev.highlights,
        [currentTopic]: [],
      },
    }));
    setClearConfirmArmed(false);
  };

  const handleMemoChange = (val: string) => {
    setUserState((prev) => ({
      ...prev,
      memos: {
        ...prev.memos,
        [currentTopic]: val,
      },
    }));
    setMemoSavedText('자동 저장됨 ✓');
    setTimeout(() => setMemoSavedText(''), 1600);
  };

  const toggleFavorite = (topic: string) => {
    setUserState((prev) => ({
      ...prev,
      favorites: {
        ...prev.favorites,
        [topic]: !prev.favorites[topic],
      },
    }));
  };

  const toggleDone = (topic: string) => {
    setUserState((prev) => ({
      ...prev,
      done: {
        ...prev.done,
        [topic]: !prev.done[topic],
      },
    }));
  };

  const handleMergeData = (incoming: Partial<StudyDatabase>) => {
    let addedTopics = 0;
    let addedScriptures = 0;
    setDb((prev) => {
      const nextStudies = { ...prev.studies };
      if (incoming.studies && typeof incoming.studies === 'object') {
        for (const [k, v] of Object.entries(incoming.studies)) {
          if (v && Array.isArray(v.sections)) {
            nextStudies[k] = v;
            addedTopics++;
          }
        }
      }
      const nextScriptures = { ...prev.scriptures };
      if (incoming.scriptures && typeof incoming.scriptures === 'object') {
        for (const [k, v] of Object.entries(incoming.scriptures)) {
          if (typeof v === 'string') {
            nextScriptures[k] = v;
            addedScriptures++;
          }
        }
      }
      return { studies: nextStudies, scriptures: nextScriptures };
    });
    return { addedTopics, addedScriptures };
  };

  const handleRestoreBackup = (newDb: StudyDatabase, newUserState: UserState) => {
    setDb({
      studies: { ...DEFAULT_STUDIES, ...(newDb.studies || {}) },
      scriptures: { ...DEFAULT_SCRIPTURES, ...(newDb.scriptures || {}) },
    });
    setUserState({
      memos: newUserState.memos || {},
      favorites: newUserState.favorites || {},
      done: newUserState.done || {},
      highlights: newUserState.highlights || {},
    });
  };

  // Current scripture lookup & context verses
  const resolvedScripture = React.useMemo(() => {
    if (!selectedScripture) return null;
    return findScriptureText(selectedScripture, db.scriptures);
  }, [selectedScripture, db.scriptures]);

  const contextVerses = React.useMemo(() => {
    if (!selectedScripture || !showContextVerses) return [];
    const book = extractBibleBook(selectedScripture);
    return Object.entries(db.scriptures)
      .filter(([ref]) => ref !== selectedScripture && extractBibleBook(ref) === book)
      .slice(0, 8);
  }, [selectedScripture, showContextVerses, db.scriptures]);

  // Cited scriptures for A4 print view
  const topicCitedRefs = React.useMemo(() => {
    if (!currentStudy) return [];
    const seen = new Set<string>();
    const list: string[] = [];
    for (const [, , refs] of currentStudy.sections) {
      for (const r of refs) {
        if (!seen.has(r)) {
          seen.add(r);
          list.push(r);
        }
      }
    }
    return list;
  }, [currentStudy]);

  const insightMeta = React.useMemo(
    () => resolveInsightMeta(currentTopic, currentStudy),
    [currentTopic, currentStudy]
  );

  const mapInfo = currentStudy?.map ? MAP_DATA[currentStudy.map] : undefined;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="header-left">
          <div className="header-title">
            <button
              type="button"
              className={`btn btn-light ${prefs.hideLeft ? '' : 'active-toggle'}`}
              onClick={() => setPrefs((p) => ({ ...p, hideLeft: !p.hideLeft }))}
              title="좌측 목차 접기/펼치기"
            >
              ☰ 목차
            </button>
            <span>📖 성경 통찰 심화 연구 노트</span>
          </div>

          <div className="progress-pill" title="전체 표제어 완독 진도율">
            <span>
              완독 {doneCount}/{allTopics.length} ({progressPct}%)
            </span>
            <div className="progress-bar-wrap">
              <div className="progress-bar-fill" style={{ width: `${progressPct}%` }} />
            </div>
          </div>
        </div>

        <div className="controls">
          <select
            className="study-select"
            value={dayFilter}
            onChange={(e) => setDayFilter(e.target.value)}
            title="일차 필터"
          >
            <option value="all">전체 일차 ({allTopics.length})</option>
            {availableDays.map((d) => (
              <option key={d} value={String(d)}>
                Day {d}
              </option>
            ))}
          </select>

          <div className="font-btn-group" title="본문 글자 크기 조절">
            {(['sm', 'md', 'lg', 'xl'] as FontSizeOption[]).map((sz) => {
              const label = sz === 'sm' ? '가-' : sz === 'md' ? '가' : sz === 'lg' ? '가+' : '가++';
              return (
                <button
                  key={sz}
                  type="button"
                  className={`font-btn ${prefs.fontSize === sz ? 'active' : ''}`}
                  onClick={() => setPrefs((p) => ({ ...p, fontSize: sz }))}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            className="btn btn-light"
            onClick={() =>
              setPrefs((p) => ({ ...p, theme: p.theme === 'light' ? 'dark' : 'light' }))
            }
            title="야간/다크 모드 전환"
          >
            {prefs.theme === 'dark' ? '☀️ 주간모드' : '🌙 야간모드'}
          </button>

          <button
            type="button"
            className={`btn btn-light ${prefs.hideRight ? 'active-toggle' : ''}`}
            onClick={() => setPrefs((p) => ({ ...p, hideRight: !p.hideRight }))}
            title="우측 보조 패널 접기/펼치기 (집중 모드)"
          >
            📖 집중모드
          </button>

          <button
            type="button"
            className="btn btn-light"
            onClick={() => setIsReviewOpen(true)}
            title="완독 현황과 형광펜·메모 모아보기"
          >
            📊 진도/묵상복습
          </button>

          <button
            type="button"
            className="btn btn-light"
            onClick={() => window.print()}
            title="현재 표제어를 A4 규격으로 인쇄하거나 PDF로 저장합니다"
          >
            🖨️ A4
          </button>

          <button
            type="button"
            className="btn btn-light"
            onClick={() => setIsMergeOpen(true)}
          >
            📥 병합/백업
          </button>
        </div>
      </header>

      <div className="main-container">
        <aside className={`sidebar ${prefs.hideLeft ? 'hidden-pane' : ''}`}>
          <div className="sidebar-header">
            <input
              type="text"
              className="study-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="표제어, 본문, 성구 검색..."
            />
            <div className="mode-switch-row">
              <div
                className={`mode-btn ${listMode === 'day' ? 'active' : ''}`}
                onClick={() => setListMode('day')}
              >
                📅 일차별 보기
              </div>
              <div
                className={`mode-btn ${listMode === 'alpha' ? 'active' : ''}`}
                onClick={() => setListMode('alpha')}
              >
                🔤 가나다 색인
              </div>
            </div>
            <div className="filter-row">
              {(
                [
                  ['all', '전체'],
                  ['fav', '⭐ 즐겨찾기'],
                  ['done', '✅ 완독'],
                  ['memo', '✍️ 메모'],
                ] as [FilterType, string][]
              ).map(([key, label]) => (
                <div
                  key={key}
                  className={`filter-chip ${statusFilter === key ? 'active' : ''}`}
                  onClick={() => setStatusFilter(key)}
                >
                  {label}
                </div>
              ))}
            </div>
          </div>

          <div className="topic-list">
            {groupedTopics.length === 0 ? (
              <div style={{ padding: '20px 10px', textAlign: 'center', fontSize: '0.86rem', color: 'var(--text-muted)' }}>
                조건에 맞는 표제어가 없습니다.
              </div>
            ) : (
              groupedTopics.map((group) => (
                <div key={group.label}>
                  <div className="day-group-title">{group.label}</div>
                  {group.items.map((topic) => {
                    const isActive = topic === currentTopic;
                    const isFav = Boolean(userState.favorites[topic]);
                    const isDone = Boolean(userState.done[topic]);
                    const hasMemo = Boolean((userState.memos[topic] || '').trim());
                    const hlCount = userState.highlights[topic]?.length || 0;
                    return (
                      <div
                        key={topic}
                        className={`topic-item ${isActive ? 'active' : ''}`}
                        onClick={() => selectTopic(topic)}
                      >
                        <span>{topic}</span>
                        <span className="topic-badges">
                          {isFav && <span title="즐겨찾기">⭐</span>}
                          {isDone && <span title="완독">✅</span>}
                          {hasMemo && <span title="개인 메모">✍️</span>}
                          {hlCount > 0 && <span title="형광펜">🖍️</span>}
                        </span>
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </aside>

        <main className="content-area">
          <section
            ref={studyPaneRef}
            className={`study-pane ${prefs.hideRight ? 'focus-mode' : ''}`}
          >
            {currentStudy && (
              <>
                <div className="print-only-header">
                  <span>📖 성경 통찰 심화 연구 노트</span>
                  <span>
                    Day {currentStudy.day} · {new Date().toLocaleDateString('ko-KR')}
                  </span>
                </div>

                <div className="topic-header">
                  <div>
                    <h1 className="topic-title">{currentTopic}</h1>
                    <div className="topic-meta">
                      Day {currentStudy.day}
                      {insightMeta.docid ? ` · 공식 통찰 DocID: ${insightMeta.docid}` : ' · WOL 검색 연동'}
                      {currentHighlights.length > 0 ? ` · 형광펜 ${currentHighlights.length}개` : ''}
                    </div>
                  </div>

                  <div className="action-btns">
                    <button
                      type="button"
                      className={`btn ${userState.favorites[currentTopic] ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => toggleFavorite(currentTopic)}
                    >
                      {userState.favorites[currentTopic] ? '⭐ 즐겨찾기됨' : '☆ 즐겨찾기'}
                    </button>
                    <button
                      type="button"
                      className={`btn ${userState.done[currentTopic] ? 'btn-primary' : 'btn-outline'}`}
                      onClick={() => toggleDone(currentTopic)}
                    >
                      {userState.done[currentTopic] ? '✅ 완독함' : '⬜ 완독 표시'}
                    </button>
                    <a
                      href={insightMeta.wolUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline"
                      style={{ textDecoration: 'none' }}
                      onClick={() => {
                        setPrefs((p) => (p.hideRight ? { ...p, hideRight: false } : p));
                        switchRightTab('insight');
                      }}
                    >
                      🔗 WOL 원문
                    </a>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={() => window.print()}
                    >
                      🖨️ A4 인쇄
                    </button>
                  </div>
                </div>

                {currentStudy.sections.map(([secTitle, secBody, refs], idx) => (
                  <div key={`${currentTopic}-${idx}`} className="section-card">
                    <div className="section-title">{secTitle}</div>
                    <div className="section-body">
                      <RichTextRenderer
                        text={secBody}
                        currentTopic={currentTopic}
                        allTopics={allTopics}
                        highlights={currentHighlights}
                        sourceFilter="study"
                        enableCrossLinks={true}
                        onCrossLinkClick={(target) => selectTopic(target)}
                        onHighlightClick={(hl) => removeHighlight(hl.id)}
                      />
                    </div>
                    {refs && refs.length > 0 && (
                      <div className="verse-tags">
                        {refs.map((ref) => (
                          <button
                            key={ref}
                            type="button"
                            className={`verse-tag ${selectedScripture === ref ? 'active-verse' : ''}`}
                            onClick={() => showScripture(ref)}
                          >
                            📜 {ref}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}

                {/* Print-only scripture summary & personal memo */}
                {topicCitedRefs.length > 0 && (
                  <div className="print-only-scriptures">
                    <h4>📜 본문 인용 성구 대조</h4>
                    {topicCitedRefs.map((ref) => {
                      const found = findScriptureText(ref, db.scriptures);
                      return (
                        <div key={ref} className="print-verse-item">
                          <strong>{ref}:</strong>{' '}
                          {found ? found.text : '(신세계역 성경 참조)'}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="print-only-memo">
                  <h4>✍️ 개인 묵상 및 연구 메모</h4>
                  <div className="print-memo-body">
                    {currentMemo.trim() || '(작성된 메모가 없습니다.)'}
                  </div>
                </div>

                <div className="print-only-footer">
                  성경 통찰 심화 연구 노트 · {currentTopic} (Day {currentStudy.day})
                </div>
              </>
            )}
          </section>

          <aside
            ref={rightPaneRef}
            className={`right-pane ${prefs.hideRight ? 'hidden-pane' : ''}`}
          >
            <div className="right-tab-bar" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'insight'}
                className={`right-tab-btn ${rightTab === 'insight' ? 'active' : ''}`}
                onClick={() => switchRightTab('insight')}
              >
                📖 통찰 원문
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rightTab === 'legacy'}
                className={`right-tab-btn ${rightTab === 'legacy' ? 'active' : ''}`}
                onClick={() => switchRightTab('legacy')}
              >
                📜 기존 내용(성구·형광펜·메모·지도)
              </button>
            </div>

            <div className={`right-tab-panel ${rightTab === 'insight' ? '' : 'hidden'}`}>
              {currentStudy && (
                <InsightViewer
                  topic={currentTopic}
                  study={currentStudy}
                  scriptures={db.scriptures}
                  onSelectScripture={(ref) => showScripture(ref)}
                />
              )}
            </div>

            <div className={`right-tab-panel ${rightTab === 'legacy' ? '' : 'hidden'}`}>
              <div className="panel-box">
                <h3>
                  <span>📜 신세계역 성구 보기 (2014년 개정판)</span>
                  <button
                    type="button"
                    className={`btn btn-outline ${showContextVerses ? 'active' : ''}`}
                    style={{ padding: '3px 8px', fontSize: '0.75rem' }}
                    onClick={() => setShowContextVerses((v) => !v)}
                    title="같은 성경 책의 앞뒤 등록 성구 문맥 함께 보기"
                  >
                    📑 앞뒤 문맥 {showContextVerses ? 'ON' : 'OFF'}
                  </button>
                </h3>

                <div id="scriptureBox" className="scripture-display">
                  {!selectedScripture ? (
                    <>
                      <div className="scripture-header-row">
                        <span className="scripture-ref">성구 안내</span>
                      </div>
                      <div>
                        본문의 성구 버튼을 누르면 여기에 신세계역 본문이 즉시 표시됩니다. (성구 본문도 드래그하여 형광펜으로 표시할 수 있습니다.)
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="scripture-header-row">
                        <span className="scripture-ref">{selectedScripture}</span>
                        <a
                          href={buildWolScriptureUrl(selectedScripture)}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            color: 'var(--accent)',
                            textDecoration: 'underline',
                          }}
                        >
                          WOL에서 전체 장 읽기 ↗
                        </a>
                      </div>

                      {resolvedScripture ? (
                        <div>
                          {resolvedScripture.matchedRef !== selectedScripture && (
                            <div style={{ fontSize: '0.78rem', marginBottom: '4px', opacity: 0.85 }}>
                              관련 등록 구절 ({resolvedScripture.matchedRef}):
                            </div>
                          )}
                          <RichTextRenderer
                            text={resolvedScripture.text}
                            currentTopic={currentTopic}
                            allTopics={[]}
                            highlights={currentHighlights}
                            sourceFilter="scripture"
                            enableCrossLinks={false}
                            onHighlightClick={(hl) => removeHighlight(hl.id)}
                          />
                        </div>
                      ) : (
                        <div>
                          이 구절은 아직 로컬 성구 사전에 등록되지 않았습니다. 위의{' '}
                          <strong>WOL에서 전체 장 읽기 ↗</strong> 링크로 바로 확인하시거나{' '}
                          <strong>📥 병합/백업</strong>에서 <code>scriptures</code> JSON을 추가할 수 있습니다.
                        </div>
                      )}

                      {showContextVerses && (
                        <div className="context-verses">
                          <div style={{ fontWeight: 700, marginBottom: '5px' }}>
                            📑 같은 성경 책({extractBibleBook(selectedScripture)}) 등록 문맥
                          </div>
                          {contextVerses.length === 0 ? (
                            <div style={{ fontSize: '0.82rem', opacity: 0.8 }}>
                              동일한 성경 책의 추가 등록 구절이 없습니다.
                            </div>
                          ) : (
                            contextVerses.map(([ref, txt]) => (
                              <div
                                key={ref}
                                className="context-verse-item"
                                onClick={() => showScripture(ref)}
                              >
                                <strong>{ref}</strong> — {txt}
                              </div>
                            ))
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>

              <div className="panel-box">
                <h3>
                  <span>🖍️ 형광펜 하이라이트 목록 ({currentHighlights.length})</span>
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{ padding: '3px 8px', fontSize: '0.75rem' }}
                    onClick={clearTopicHighlights}
                  >
                    {clearConfirmArmed ? '한 번 더 누르면 삭제' : '전체 지우기'}
                  </button>
                </h3>
                <div className="hl-list">
                  {currentHighlights.length === 0 ? (
                    <div style={{ fontSize: '0.83rem', color: 'var(--text-muted)' }}>
                      본문이나 성구에서 원하는 구절을 드래그하면 색상별 형광펜을 칠할 수 있습니다.
                    </div>
                  ) : (
                    currentHighlights.map((hl) => (
                      <div key={hl.id} className="hl-item">
                        <div className="hl-item-text">
                          <span
                            className="hl-item-badge"
                            style={{ background: getHighlightBadgeBg(hl.color) }}
                          >
                            {getHighlightColorLabel(hl.color)}
                          </span>
                          {hl.source === 'scripture' && hl.ref && (
                            <span style={{ fontSize: '0.75rem', color: 'var(--accent)', fontWeight: 700, marginRight: '4px' }}>
                              [{hl.ref}]
                            </span>
                          )}
                          <span>{hl.text}</span>
                        </div>
                        <button
                          type="button"
                          className="hl-del-btn"
                          onClick={() => removeHighlight(hl.id)}
                          title="이 형광펜 삭제"
                        >
                          ✕
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              <div className="panel-box">
                <h3>
                  <span>✍️ 개인 묵상 및 연구 메모</span>
                  <span style={{ fontSize: '0.78rem', color: '#16a34a' }}>{memoSavedText}</span>
                </h3>
                <textarea
                  className="study-textarea"
                  value={currentMemo}
                  onChange={(e) => handleMemoChange(e.target.value)}
                  placeholder="이 표제어에 대한 개인 묵상, 발표 요점, 적용점을 자유롭게 기록하세요. 자동 저장됩니다."
                />
              </div>

              {mapInfo && (
                <div className="panel-box">
                  <h3>🗺️ 성경 지리 및 관련 자료</h3>
                  <div className="map-box">
                    <div style={{ fontWeight: 800, color: 'var(--primary)', marginBottom: '4px' }}>
                      {mapInfo.title}
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '6px' }}>
                      위치: {mapInfo.region}
                    </div>
                    <p style={{ margin: '0 0 8px 0', lineHeight: 1.55 }}>{mapInfo.summary}</p>
                    <div style={{ fontSize: '0.82rem', marginBottom: '8px' }}>
                      <strong>주요 지명:</strong> {mapInfo.keyPlaces.join(' · ')}
                    </div>
                    <a
                      href={`https://wol.jw.org/ko/wol/s/r8/lp-ko?q=${encodeURIComponent(mapInfo.wolMapQuery)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline"
                      style={{ textDecoration: 'none', fontSize: '0.8rem', padding: '4px 10px' }}
                    >
                      🗺️ WOL 성경 지도/자료 보기 ↗
                    </a>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </main>
      </div>

      {/* 드래그 시 나타나는 플로팅 형광펜 툴바 */}
      {hlToolbar.visible && (
        <div
          className="hl-toolbar"
          style={{ left: `${hlToolbar.x}px`, top: `${hlToolbar.y}px` }}
          onMouseDown={(e) => e.preventDefault()}
        >
          <span className="hl-label">형광펜</span>
          <button
            type="button"
            className="hl-swatch yellow"
            title="노랑 형광펜"
            onClick={() => applyHighlight('yellow')}
          />
          <button
            type="button"
            className="hl-swatch green"
            title="초록 형광펜"
            onClick={() => applyHighlight('green')}
          />
          <button
            type="button"
            className="hl-swatch pink"
            title="분홍 형광펜"
            onClick={() => applyHighlight('pink')}
          />
          <button
            type="button"
            className="hl-swatch blue"
            title="하늘 형광펜"
            onClick={() => applyHighlight('blue')}
          />
        </div>
      )}

      <ReviewModal
        isOpen={isReviewOpen}
        studies={db.studies}
        userState={userState}
        onClose={() => setIsReviewOpen(false)}
        onJumpToTopic={(topic) => selectTopic(topic)}
      />

      <MergeBackupModal
        isOpen={isMergeOpen}
        db={db}
        userState={userState}
        onClose={() => setIsMergeOpen(false)}
        onMergeData={handleMergeData}
        onRestoreBackup={handleRestoreBackup}
      />
    </div>
  );
}
