import { useState } from 'react';
import { useGame } from '../context/GameContext';

const SaveModal = () => {
  const { showModal, setShowModal, getAllSaves, saveGame, loadGame, deleteSave, startNewGame } = useGame();
  const [saveName, setSaveName] = useState('');

  if (showModal !== 'save') return null;

  const saves = getAllSaves();

  const handleSave = () => {
    saveGame(saveName || undefined);
    setShowModal(null);
  };

  return (
    <div className="modal-overlay" onClick={() => setShowModal(null)}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <h2 className="modal-title">💾 存档管理</h2>
        
        <div style={{ marginBottom: '1.5rem' }}>
          <input
            type="text"
            placeholder="输入存档名称（可选）"
            value={saveName}
            onChange={e => setSaveName(e.target.value)}
            style={{
              width: '100%',
              padding: '0.8rem 1rem',
              borderRadius: '8px',
              border: '1px solid rgba(255,255,255,0.2)',
              background: 'rgba(255,255,255,0.1)',
              color: 'white',
              fontSize: '1rem'
            }}
          />
        </div>

        <h3 style={{ marginBottom: '1rem', fontSize: '1.1rem' }}>现有存档</h3>
        {saves.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📭</div>
            <p>暂无存档</p>
          </div>
        ) : (
          <div className="save-list">
            {saves.map(save => (
              <div key={save.id} className="save-item">
                <div className="save-info">
                  <h4>{save.name || '未命名存档'}</h4>
                  <p>第 {save.currentDay} 天 · 金币 {save.resources.gold}</p>
                </div>
                <div className="save-actions">
                  <button className="btn btn-sm btn-secondary" onClick={() => loadGame(save.id)}>
                    读取
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => deleteSave(save.id)}>
                    删除
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="save-modal-actions">
          <button className="btn btn-success" onClick={handleSave}>
            保存当前进度
          </button>
          <button className="btn btn-primary" onClick={startNewGame}>
            开始新游戏
          </button>
          <button className="btn btn-secondary" onClick={() => setShowModal(null)}>
            关闭
          </button>
        </div>
      </div>
    </div>
  );
};

export default SaveModal;
