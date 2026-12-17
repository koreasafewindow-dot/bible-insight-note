import React from 'react';
import { StudyDatabase, UserState } from '../types';

interface MergeBackupModalProps {
  isOpen: boolean;
  db: StudyDatabase;
  userState: UserState;
  onClose: () => void;
  onMergeData: (incoming: Partial<StudyDatabase>) => { addedTopics: number; addedScriptures: number };
  onRestoreBackup: (db: StudyDatabase, userState: UserState) => void;
}

const SAMPLE_JSON = `{
  "studies": {
    "예시 표제어": {
      "day": 14,
      "docid": "000000",
      "par": "",
      "map": "canaan",
      "sections": [
        ["📌 핵심 사실 및 역사·지리·원어 배경", "여기에 본문 내용을 입력합니다.", ["창세기 1:1"]],
        ["🔗 성경 전체 주제와의 연결점", "성경 주제와의 연결점을 입력합니다.", []],
        ["💎 놓치기 쉬운 세부 사항 및 실용적 유익점", "세부 사항을 입력합니다.", []],
        ["❓ 개인 묵상 및 연구 질문", "묵상 질문을 입력합니다.", []]
      ]
    }
  },
  "scriptures": {
    "창세기 1:1": "시초에 하느님께서 하늘과 땅을 창조하셨다."
  }
}`;

export const MergeBackupModal: React.FC<MergeBackupModalProps> = ({
  isOpen,
  db,
  userState,
  onClose,
  onMergeData,
  onRestoreBackup,
}) => {
  const [activeTab, setActiveTab] = React.useState<'merge' | 'backup'>('merge');
  const [jsonInput, setJsonInput] = React.useState('');
  const [mergeStatus, setMergeStatus] = React.useState<{ ok: boolean; msg: string } | null>(null);
  const [backupStatus, setBackupStatus] = React.useState<{ ok: boolean; msg: string } | null>(null);

  if (!isOpen) return null;

  const handleMerge = () => {
    try {
      const parsed = JSON.parse(jsonInput);
      if (!parsed || typeof parsed !== 'object') {
        setMergeStatus({ ok: false, msg: '유효한 JSON 객체 형식이 아닙니다.' });
        return;
      }
      const { addedTopics, addedScriptures } = onMergeData(parsed);
      setMergeStatus({
        ok: true,
        msg: `기존 메모와 형광펜을 안전하게 유지한 채 표제어 ${addedTopics}개, 성구 ${addedScriptures}개를 병합했습니다.`,
      });
      setJsonInput('');
    } catch (err) {
      setMergeStatus({
        ok: false,
        msg: `JSON 파싱 오류: ${err instanceof Error ? err.message : '형식을 확인하세요.'}`,
      });
    }
  };

  const handleCopySample = async () => {
    try {
      await navigator.clipboard.writeText(SAMPLE_JSON);
      setMergeStatus({ ok: true, msg: 'JSON 형식 예시를 클립보드에 복사했습니다.' });
    } catch {
      setJsonInput(SAMPLE_JSON);
      setMergeStatus({ ok: true, msg: '입력창에 JSON 형식 예시를 채워 넣었습니다.' });
    }
  };

  const handleDownloadBackup = () => {
    const payload = {
      version: 2,
      exportedAt: new Date().toISOString(),
      db,
      userState,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `insight_study_backup_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupStatus({ ok: true, msg: '전체 데이터 백업 파일(.json)을 다운로드했습니다.' });
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (parsed.db && parsed.userState) {
          onRestoreBackup(parsed.db, parsed.userState);
          setBackupStatus({ ok: true, msg: '백업 파일에서 연구 데이터, 메모, 형광펜, 진도 기록을 복원했습니다.' });
        } else if (parsed.studies || parsed.scriptures) {
          const { addedTopics, addedScriptures } = onMergeData(parsed);
          setBackupStatus({
            ok: true,
            msg: `JSON 파일에서 표제어 ${addedTopics}개, 성구 ${addedScriptures}개를 불러왔습니다.`,
          });
        } else {
          setBackupStatus({ ok: false, msg: '올바른 백업 파일 구조가 아닙니다.' });
        }
      } catch (err) {
        setBackupStatus({
          ok: false,
          msg: `파일 복원 오류: ${err instanceof Error ? err.message : 'JSON 형식을 확인하세요.'}`,
        });
      }
    };
    reader.readAsText(file, 'utf-8');
    e.target.value = '';
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>📥 데이터 병합 및 전체 백업</h2>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            닫기 ✕
          </button>
        </div>

        <div className="modal-tabs">
          <button
            type="button"
            className={`tab-btn ${activeTab === 'merge' ? 'active' : ''}`}
            onClick={() => setActiveTab('merge')}
          >
            ➕ 새 일차 JSON 병합하기
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === 'backup' ? 'active' : ''}`}
            onClick={() => setActiveTab('backup')}
          >
            💾 전체 백업 / 복원
          </button>
        </div>

        {activeTab === 'merge' ? (
          <div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '10px' }}>
              새 일차 JSON 데이터를 붙여넣고 <strong>기존 메모 유지하며 병합하기</strong>를 누르세요. 개인 메모, 형광펜 하이라이트, 즐겨찾기, 완독 체크는 덮어쓰지 않고 안전하게 유지됩니다.
            </p>
            <textarea
              className="study-textarea"
              value={jsonInput}
              onChange={(e) => setJsonInput(e.target.value)}
              style={{ minHeight: '190px', fontFamily: 'monospace', fontSize: '0.83rem' }}
              placeholder='{"studies": {...}, "scriptures": {...}}'
            />
            <div style={{ display: 'flex', gap: '8px', marginTop: '10px', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={handleMerge}>
                기존 메모 유지하며 병합하기
              </button>
              <button type="button" className="btn btn-outline" onClick={handleCopySample}>
                📋 JSON 형식 예시 복사
              </button>
            </div>
            {mergeStatus && (
              <div className={`status-msg ${mergeStatus.ok ? 'status-ok' : 'status-err'}`}>
                {mergeStatus.msg}
              </div>
            )}
          </div>
        ) : (
          <div>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '12px' }}>
              현재 저장된 모든 연구 데이터, 성구, 개인 메모, <strong>형광펜 하이라이트</strong>, 즐겨찾기, 완독 기록을 하나의 JSON 파일로 백업하거나 복원합니다.
            </p>
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '14px' }}>
              <button type="button" className="btn btn-primary" onClick={handleDownloadBackup}>
                ⬇️ 전체 데이터 백업 파일 다운로드 (.json)
              </button>
              <label className="btn btn-outline" style={{ cursor: 'pointer' }}>
                ⬆️ 백업 파일 불러오기
                <input
                  type="file"
                  accept=".json"
                  style={{ display: 'none' }}
                  onChange={handleRestoreFile}
                />
              </label>
            </div>
            {backupStatus && (
              <div className={`status-msg ${backupStatus.ok ? 'status-ok' : 'status-err'}`}>
                {backupStatus.msg}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
