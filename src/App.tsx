import { useGame } from './context/GameContext';
import PixiBackground from './components/PixiBackground';
import MainPanel from './components/MainPanel';
import OrdersList from './components/OrdersList';
import CharactersList from './components/CharactersList';
import IngredientsList from './components/IngredientsList';
import TutorialModal from './components/TutorialModal';
import EventModal from './components/EventModal';
import SaveModal from './components/SaveModal';
import EndingModal from './components/EndingModal';
import './index.css';

function GameContent() {
  const { saveData, resumeGame, setShowModal, startNewGame } = useGame();

  if (!saveData) {
    return null;
  }

  return (
    <>
      <MainPanel />
      <div className="game-content">
        <OrdersList />
        <CharactersList />
        <IngredientsList />
      </div>
      <TutorialModal />
      <EventModal />
      <SaveModal />
      <EndingModal />
      
      {saveData.isPaused && (
        <div className="modal-overlay" onClick={() => resumeGame()}>
          <div className="modal-content" style={{ textAlign: 'center' }} onClick={e => e.stopPropagation()}>
            <h2 className="modal-title">⏸️ 游戏暂停</h2>
            <p style={{ marginBottom: '2rem', opacity: 0.8 }}>
              游戏已暂停，时间不再流逝
            </p>
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
              <button className="btn btn-primary btn-lg" onClick={() => resumeGame()}>
                继续游戏
              </button>
              <button className="btn btn-secondary btn-lg" onClick={() => setShowModal('save')}>
                存档管理
              </button>
              <button className="btn btn-danger btn-lg" onClick={() => startNewGame()}>
                重新开始
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function App() {
  return (
    <div className="app">
      <PixiBackground />
      <GameContent />
    </div>
  );
}

export default App;
