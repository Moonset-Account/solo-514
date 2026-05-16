import { useGame } from '../context/GameContext';
import { INITIAL_INGREDIENTS } from '../data/gameData';

const OrdersList = () => {
  const { saveData, acceptOrder, completeOrder, canCompleteOrder, getOrderDaysRemaining } = useGame();

  if (!saveData) return null;

  const getIngredientName = (id: string) => {
    return INITIAL_INGREDIENTS.find(i => i.id === id)?.name || id;
  };

  return (
    <div className="section">
      <h3 className="section-title">📋 订单列表</h3>
      <div className="orders-grid">
        {saveData.orders.map(order => {
          const { canComplete, reason } = canCompleteOrder(order.id);
          const daysRemaining = getOrderDaysRemaining(order);
          
          return (
            <div
              key={order.id}
              className={`order-card 
                ${order.isAccepted ? 'accepted' : ''} 
                ${order.isCompleted ? 'completed' : ''}
                ${order.isFailed ? 'failed' : ''}`}
            >
              <div className="order-header">
                <span className="order-title">{order.title}</span>
                <span className={`order-difficulty difficulty-${order.difficulty}`}>
                  {order.difficulty === 'easy' && '简单'}
                  {order.difficulty === 'medium' && '中等'}
                  {order.difficulty === 'hard' && '困难'}
                </span>
              </div>
              <p style={{ fontSize: '0.9rem', marginBottom: '0.5rem', opacity: 0.8 }}>
                客户: {order.customerName}
              </p>
              <p className="order-description">{order.description}</p>
              
              <div style={{ marginBottom: '0.8rem', fontSize: '0.85rem' }}>
                <div style={{ marginBottom: '0.3rem', fontWeight: '500' }}>所需材料:</div>
                {order.requirements.ingredientIds.map((ingId, idx) => {
                  const ingredient = saveData.resources.ingredients.find(i => i.id === ingId);
                  const hasEnough = (ingredient?.quantity ?? 0) >= order.requirements.ingredientQuantities[idx];
                  return (
                    <div key={ingId} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.2rem' }}>
                      <span>{getIngredientName(ingId)}</span>
                      <span style={{ color: hasEnough ? '#4ade80' : '#f87171' }}>
                        需要 {order.requirements.ingredientQuantities[idx]}
                      </span>
                    </div>
                  );
                })}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.3rem' }}>
                  <span>精力消耗</span>
                  <span style={{ color: saveData.resources.energy >= order.requirements.energyCost ? '#4ade80' : '#f87171' }}>
                    {order.requirements.energyCost}
                  </span>
                </div>
              </div>

              <div className="order-rewards">
                <span className="reward-item">💰 {order.reward.gold}</span>
                <span className="reward-item">⭐ {order.reward.reputation}</span>
                {order.reward.affection && (
                  <span className="reward-item">💕 +{order.reward.affection.amount}</span>
                )}
              </div>

              {order.isAccepted && !order.isCompleted && !order.isFailed && (
                <div style={{ marginBottom: '0.8rem', fontSize: '0.9rem' }}>
                  <span style={{ color: daysRemaining <= 1 ? '#f87171' : '#fbbf24' }}>
                    ⏰ 剩余 {daysRemaining} 天
                  </span>
                </div>
              )}

              <div className="order-actions">
                {!order.isAccepted && !order.isCompleted && !order.isFailed && (
                  <button className="btn btn-sm btn-primary" onClick={() => acceptOrder(order.id)}>
                    接受订单
                  </button>
                )}
                {order.isAccepted && !order.isCompleted && !order.isFailed && (
                  <>
                    <button 
                      className="btn btn-sm btn-success" 
                      onClick={() => completeOrder(order.id)}
                      disabled={!canComplete}
                      title={reason}
                    >
                      完成订单
                    </button>
                    {!canComplete && <span style={{ fontSize: '0.75rem', color: '#f87171', marginLeft: '0.5rem' }}>{reason}</span>}
                  </>
                )}
                {order.isCompleted && (
                  <span style={{ color: '#4ade80', fontWeight: '600' }}>✓ 已完成</span>
                )}
                {order.isFailed && (
                  <span style={{ color: '#f87171', fontWeight: '600' }}>✗ 已过期</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default OrdersList;
