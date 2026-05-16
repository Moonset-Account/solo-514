import { useGame } from '../context/GameContext';

const IngredientsList = () => {
  const { saveData, buyIngredient, sellIngredient } = useGame();

  if (!saveData) return null;

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'top': return '前调';
      case 'middle': return '中调';
      case 'base': return '基调';
      default: return type;
    }
  };

  return (
    <div className="section">
      <h3 className="section-title">🌸 香料库存</h3>
      <div className="ingredients-grid">
        {saveData.resources.ingredients.map(ingredient => (
          <div key={ingredient.id} className="ingredient-card">
            <div className="ingredient-name">
              {ingredient.name}
              <span className={`ingredient-type type-${ingredient.type}`}>
                {getTypeLabel(ingredient.type)}
              </span>
            </div>
            <div className="ingredient-quantity">
              库存: {ingredient.quantity}
            </div>
            <div className="ingredient-actions">
              <button
                className="btn btn-xs btn-primary"
                onClick={() => buyIngredient(ingredient.id, 1)}
                disabled={saveData.resources.gold < ingredient.buyPrice}
              >
                买 ({ingredient.buyPrice}💰)
              </button>
              <button
                className="btn btn-xs btn-secondary"
                onClick={() => sellIngredient(ingredient.id, 1)}
                disabled={ingredient.quantity <= 0}
              >
                卖 (+{ingredient.sellPrice}💰)
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default IngredientsList;
