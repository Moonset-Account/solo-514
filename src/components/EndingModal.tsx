import { useGame } from '../context/GameContext';
import { ENDINGS } from '../data/gameData';

const EndingModal = () => {
  const { saveData, showModal, setShowModal, startNewGame } = useGame();

  if (showModal !== 'ending' || !saveData) return null;

  const ending = ENDINGS.find(e => e.id === saveData.currentEndingId);

  if (!ending) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div className="ending-content">
          <div className="ending-icon">{ending.image}</div>
          <h2 className="ending-title">{ending.title}</h2>
          <p className="ending-description">{ending.description}</p>
          
          <div className="ending-stats">
            <div className="ending-stat">
              <div className="ending-stat-value">{saveData.stats.totalOrdersCompleted}</div>
              <div className="ending-stat-label">完成订单</div>
            </div>
            <div className="ending-stat">
              <div className="ending-stat-value">{saveData.resources.gold}</div>
              <div className="ending-stat-label">最终金币</div>
            </div>
            <div className="ending-stat">
              <div className="ending-stat-value">{saveData.stats.highestReputation}</div>
              <div className="ending-stat-label">最高声望</div>
            </div>
            <div className="ending-stat">
              <div className="ending-stat-value">{saveData.stats.totalEventsTriggered}</div>
              <div className="ending-stat-label">触发事件</div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
            <button className="btn btn-primary btn-lg" onClick={startNewGame}>
              再来一局
            </button>
            <button className="btn btn-secondary btn-lg" onClick={() => setShowModal(null)}>
              查看结果
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EndingModal;
