import { useGame } from '../context/GameContext';

const StartScreen = () => {
  const { startNewGame, getAllSaves, loadGame } = useGame();
  const saves = getAllSaves();

  return (
    <div className="start-screen">
      <div className="game-logo">🧪</div>
      <h1 className="game-title">手工香水工作室</h1>
      <p className="game-subtitle">调香与客诉处理模拟游戏</p>
      
      <div className="start-actions">
        <button className="btn btn-primary btn-lg" onClick={startNewGame}>
          🎮 开始新游戏
        </button>
        
        {saves.length > 0 && (
          <>
            <p style={{ color: 'rgba(255,255,255,0.6)', margin: '1rem 0 0.5rem' }}>
              继续游戏
            </p>
            {saves.slice(0, 3).map(save => (
              <button
                key={save.id}
                className="btn btn-secondary"
                onClick={() => loadGame(save.id)}
                style={{ justifyContent: 'space-between' }}
              >
                <span>{save.name || '未命名存档'}</span>
                <span style={{ fontSize: '0.85rem', opacity: 0.7 }}>
                  第{save.currentDay}天
                </span>
              </button>
            ))}
          </>
        )}
      </div>
    </div>
  );
};

export default StartScreen;
