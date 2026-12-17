import React from 'react';
import { StudyEntry, UserState } from '../types';
import { getHighlightBadgeBg, getHighlightColorLabel } from '../utils/insightHelpers';

interface ReviewModalProps {
  isOpen: boolean;
  studies: Record<string, StudyEntry>;
  userState: UserState;
  onClose: () => void;
  onJumpToTopic: (topic: string) => void;
}

type ReviewTab = 'all' | 'memo' | 'hl';

export const ReviewModal: React.FC<ReviewModalProps> = ({
  isOpen,
  studies,
  userState,
  onClose,
  onJumpToTopic,
}) => {
  const [tab, setTab] = React.useState<ReviewTab>('all');

  if (!isOpen) return null;

  const allTopics = Object.keys(studies);
  const totalCount = allTopics.length;
  const doneCount = allTopics.filter((t) => userState.done[t]).length;
  const favCount = allTopics.filter((t) => userState.favorites[t]).length;
  const memoCount = allTopics.filter((t) => (userState.memos[t] || '').trim().length > 0).length;
  const totalHighlights = allTopics.reduce(
    (sum, t) => sum + (userState.highlights[t]?.length || 0),
    0
  );
  const progressPct = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const entries = allTopics
    .map((topic) => ({
      topic,
      day: studies[topic].day,
      memo: (userState.memos[topic] || '').trim(),
      highlights: userState.highlights[topic] || [],
      isDone: Boolean(userState.done[topic]),
      isFav: Boolean(userState.favorites[topic]),
    }))
    .filter((item) => {
      if (tab === 'memo') return item.memo.length > 0;
      if (tab === 'hl') return item.highlights.length > 0;
      return item.memo.length > 0 || item.highlights.length > 0;
    });

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>📊 연구 진도율 및 묵상·형광펜 복습</h2>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            닫기 ✕
          </button>
        </div>

        <div className="review-stat-grid">
          <div className="review-stat-card">
            <div className="review-stat-num">
              {doneCount}/{totalCount} ({progressPct}%)
            </div>
            <div className="review-stat-label">전체 완독 진도</div>
          </div>
          <div className="review-stat-card">
            <div className="review-stat-num">{favCount}</div>
            <div className="review-stat-label">⭐ 즐겨찾기</div>
          </div>
          <div className="review-stat-card">
            <div className="review-stat-num">{memoCount}</div>
            <div className="review-stat-label">✍️ 작성된 묵상 메모</div>
          </div>
          <div className="review-stat-card">
            <div className="review-stat-num">{totalHighlights}</div>
            <div className="review-stat-label">🖍️ 형광펜 구절</div>
          </div>
        </div>

        <div className="modal-tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'all' ? 'active' : ''}`}
            onClick={() => setTab('all')}
          >
            📝 메모·형광펜 전체 모아보기
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'memo' ? 'active' : ''}`}
            onClick={() => setTab('memo')}
          >
            ✍️ 개인 묵상 메모만
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'hl' ? 'active' : ''}`}
            onClick={() => setTab('hl')}
          >
            🖍️ 형광펜 구절만
          </button>
        </div>

        <div style={{ maxHeight: '52vh', overflowY: 'auto' }}>
          {entries.length === 0 ? (
            <div style={{ padding: '24px 12px', textAlign: 'center', color: 'var(--text-muted)' }}>
              아직 기록된 {tab === 'memo' ? '개인 묵상 메모' : tab === 'hl' ? '형광펜 구절' : '메모나 형광펜'}가 없습니다.
            </div>
          ) : (
            entries.map((item) => (
              <div key={item.topic} className="review-entry">
                <div className="review-entry-header">
                  <span
                    className="review-entry-title"
                    onClick={() => {
                      onJumpToTopic(item.topic);
                      onClose();
                    }}
                  >
                    {item.topic} (Day {item.day})
                  </span>
                  <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    {item.isFav ? '⭐ ' : ''}
                    {item.isDone ? '✅ 완독' : '📖 연구 중'}
                  </span>
                </div>

                {item.memo && tab !== 'hl' && (
                  <div
                    style={{
                      fontSize: '0.88rem',
                      whiteSpace: 'pre-wrap',
                      background: 'var(--card-bg)',
                      border: '1px solid var(--border-light)',
                      borderRadius: '6px',
                      padding: '8px 10px',
                      marginBottom: item.highlights.length > 0 && tab !== 'memo' ? '8px' : 0,
                    }}
                  >
                    <strong style={{ color: 'var(--primary)', fontSize: '0.8rem' }}>✍️ 개인 메모:</strong>
                    <div style={{ marginTop: '3px' }}>{item.memo}</div>
                  </div>
                )}

                {item.highlights.length > 0 && tab !== 'memo' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    {item.highlights.map((hl) => (
                      <div
                        key={hl.id}
                        style={{
                          fontSize: '0.84rem',
                          padding: '6px 9px',
                          borderRadius: '6px',
                          background: 'var(--hl-item-bg)',
                          border: '1px solid var(--border-light)',
                        }}
                      >
                        <span
                          className="hl-item-badge"
                          style={{ background: getHighlightBadgeBg(hl.color) }}
                        >
                          {getHighlightColorLabel(hl.color)}
                        </span>
                        <span>{hl.text}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
