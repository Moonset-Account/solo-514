import { useGame } from '../context/GameContext';
import { PHASE_NAMES, MAX_DAYS, PHASES_PER_DAY } from '../data/gameData';

const MainPanel = () => {
  const { saveData, advancePhase, setShowModal, pauseGame, resumeGame } = useGame();

  if (!saveData) return null;

  const progressPercent = ((saveData.currentDay - 1) * PHASES_PER_DAY + saveData.currentPhase) / (MAX_DAYS * PHASES_PER_DAY) * 100;

  return (
    <div className="main-panel">
      <div className="resources">
        <div className="resource-item">
          <span className="resource-icon">💰</span>
          <span className="resource-value">{saveData.resources.gold}</span>
          <span>金币</span>
        </div>
        <div className="resource-item">
          <span className="resource-icon">⭐</span>
          <span className="resource-value">{saveData.resources.reputation}</span>
          <span>声望</span>
        </div>
        <div className="resource-item">
          <span className="resource-icon">⚡</span>
          <span className="resource-value">{saveData.resources.energy}/{saveData.resources.maxEnergy}</span>
          <span>精力</span>
        </div>
      </div>

      <div className="time-display">
        <div style={{ marginRight: '1rem' }}>
          <div>第 {saveData.currentDay}/{MAX_DAYS} 天</div>
          <div style={{ fontSize: '0.85rem', opacity: 0.7 }}>{PHASE_NAMES[saveData.currentPhase]}</div>
        </div>
        <div style={{ width: '150px', height: '8px', background: 'rgba(255,255,255,0.2)', borderRadius: '4px', overflow: 'hidden' }}>
          <div 
            style={{ 
              height: '100%', 
              background: 'linear-gradient(90deg, #667eea, #764ba2)', 
              width: `${progressPercent}%`,
              transition: 'width 0.3s ease'
            }} 
          />
        </div>
      </div>

      <div className="game-actions">
        <button className="btn btn-primary" onClick={advancePhase} disabled={saveData.isPaused}>
          ⏭️ 下一阶段
        </button>
        {saveData.isPaused ? (
          <button className="btn btn-success" onClick={resumeGame}>
            ▶️ 继续
          </button>
        ) : (
          <button className="btn btn-secondary" onClick={pauseGame}>
            ⏸️ 暂停
          </button>
        )}
        <button className="btn btn-secondary" onClick={() => setShowModal('save')}>
          💾 存档
        </button>
      </div>
    </div>
  );
};

export default MainPanel;
