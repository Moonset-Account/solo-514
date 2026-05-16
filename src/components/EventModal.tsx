import { useGame } from '../context/GameContext';

const EventModal = () => {
  const { currentEvent, makeChoice } = useGame();

  if (!currentEvent) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content">
        <div style={{ textAlign: 'center' }}>
          <span className={`event-type-badge type-${currentEvent.type}`}>
            {currentEvent.type === 'complaint' && '客诉'}
            {currentEvent.type === 'special' && '特殊事件'}
            {currentEvent.type === 'story' && '剧情事件'}
            {currentEvent.type === 'random' && '随机事件'}
          </span>
        </div>
        <h2 className="modal-title">{currentEvent.title}</h2>
        <p className="event-description">{currentEvent.description}</p>
        <div className="choices-list">
          {currentEvent.choices.map(choice => (
            <button
              key={choice.id}
              className="choice-btn"
              onClick={() => makeChoice(currentEvent.id, choice.id)}
            >
              {choice.text}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default EventModal;
