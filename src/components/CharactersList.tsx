import { useGame } from '../context/GameContext';

const CharactersList = () => {
  const { saveData } = useGame();

  if (!saveData) return null;

  const relationshipLevels = ['陌生人', '相识', '朋友', '挚友', '知己'];

  return (
    <div className="section">
      <h3 className="section-title">👥 角色关系</h3>
      <div className="characters-grid">
        {saveData.characters.map(character => (
          <div key={character.id} className="character-card">
            <div className="character-avatar">{character.avatar}</div>
            <div className="character-info">
              <div className="character-name">{character.name}</div>
              <div className="character-role">{character.role}</div>
              <div className="affection-bar">
                <div
                  className="affection-fill"
                  style={{ width: `${character.affection}%` }}
                />
              </div>
              <div className="affection-label">
                <span>好感度: {character.affection}</span>
                <span>{relationshipLevels[Math.min(Math.floor(character.affection / 25), 4)]}</span>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default CharactersList;
