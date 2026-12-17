import React from 'react';
import { StudyEntry } from '../types';
import {
  buildWolScriptureUrl,
  findScriptureText,
  resolveInsightMeta,
} from '../utils/insightHelpers';

interface InsightViewerProps {
  topic: string;
  study: StudyEntry;
  scriptures: Record<string, string>;
  onSelectScripture: (ref: string) => void;
}

export const InsightViewer: React.FC<InsightViewerProps> = ({
  topic,
  study,
  scriptures,
  onSelectScripture,
}) => {
  const [showIframe, setShowIframe] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    setCopied(false);
  }, [topic]);

  const meta = React.useMemo(() => resolveInsightMeta(topic, study), [topic, study]);

  const allCitedRefs = React.useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const [, , refs] of study.sections) {
      for (const r of refs) {
        if (!seen.has(r)) {
          seen.add(r);
          list.push(r);
        }
      }
    }
    return list;
  }, [study]);

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(meta.wolUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <div className="panel-box">
        <h3>
          <span>📖 공식 성경 통찰(it) 원문 뷰어</span>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600 }}>
            {meta.docid ? `항목: ${meta.matchedKey}` : 'WOL 검색 연동'}
          </span>
        </h3>

        <div className="insight-meta-grid">
          <div className="insight-meta-item">
            <div className="insight-meta-label">현재 표제어</div>
            <div className="insight-meta-val">{topic}</div>
          </div>
          <div className="insight-meta-item">
            <div className="insight-meta-label">연구 일차</div>
            <div className="insight-meta-val">Day {study.day}</div>
          </div>
          <div className="insight-meta-item">
            <div className="insight-meta-label">문서 ID (DocID)</div>
            <div className="insight-meta-val">{meta.docid || '자동 검색'}</div>
          </div>
          <div className="insight-meta-item">
            <div className="insight-meta-label">지정 단락</div>
            <div className="insight-meta-val">{study.par?.trim() || '전체 본문'}</div>
          </div>
        </div>

        <div className="insight-viewer-actions">
          <a
            href={meta.wolUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
            style={{ textDecoration: 'none' }}
          >
            🔗 WOL 통찰 원문 열기
          </a>
          <a
            href={meta.searchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-outline"
            style={{ textDecoration: 'none' }}
          >
            🔍 WOL 통합 검색
          </a>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setShowIframe((prev) => !prev)}
          >
            {showIframe ? '🙈 내장 뷰어 닫기' : '🖥️ 패널 내 iframe 시도'}
          </button>
          <button type="button" className="btn btn-outline" onClick={handleCopyUrl}>
            {copied ? '✅ URL 복사됨' : '📋 원문 URL 복사'}
          </button>
        </div>

        <div className="insight-notice">
          <strong>안내:</strong> 워치타워 온라인 라이브러리(<code>wol.jw.org</code>)의 브라우저 보안 정책(<code>X-Frame-Options</code> / CSP)으로 인해 일부 브라우저나 환경에서는 패널 내 iframe 직접 표시가 차단될 수 있습니다. 화면이 보이지 않을 경우 <strong>🔗 WOL 통찰 원문 열기</strong> 버튼을 누르면 공식 한국어 《성경 통찰》 원문이 새 창으로 바로 열립니다.
        </div>

        {showIframe && (
          <div className="insight-iframe-wrap">
            <div className="insight-iframe-bar">
              <span>WOL 원문 미리보기 ({meta.docid || topic})</span>
              <a
                href={meta.wolUrl}
                target="_blank"
                rel="noopener noreferrer"
                style={{ color: 'var(--primary)', textDecoration: 'underline' }}
              >
                새 창으로 열기 ↗
              </a>
            </div>
            <iframe
              className="insight-iframe"
              src={meta.wolUrl}
              title={`성경 통찰 원문 - ${topic}`}
              referrerPolicy="no-referrer"
            />
          </div>
        )}
      </div>

      <div className="panel-box">
        <h3>
          <span>📑 본문 인용 성구 빠른 대조 ({allCitedRefs.length})</span>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 500 }}>
            성구 클릭 시 기존 탭으로 자동 전환
          </span>
        </h3>

        {allCitedRefs.length === 0 ? (
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            이 표제어에는 등록된 인용 성구가 없습니다.
          </div>
        ) : (
          <div className="insight-ref-list">
            {allCitedRefs.map((ref) => {
              const found = findScriptureText(ref, scriptures);
              return (
                <div key={ref} className="insight-ref-card">
                  <div className="insight-ref-head">
                    <span
                      className="insight-ref-link"
                      onClick={() => onSelectScripture(ref)}
                      title="클릭하여 우측 기존 내용 탭에서 성구와 앞뒤 문맥 보기"
                    >
                      📜 {ref}
                    </span>
                    <a
                      href={buildWolScriptureUrl(ref)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textDecoration: 'none' }}
                    >
                      WOL 보기 ↗
                    </a>
                  </div>
                  <div style={{ color: 'var(--text-body)', fontSize: '0.84rem' }}>
                    {found
                      ? found.text
                      : '로컬 성구 DB에 미등록된 구절입니다. 위 성구를 클릭하거나 WOL 보기 링크를 통해 원문을 확인하세요.'}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </>
  );
};
