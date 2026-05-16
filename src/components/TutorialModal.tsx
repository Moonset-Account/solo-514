import { useGame } from '../context/GameContext';

const TutorialModal = () => {
  const { showTutorial, completeTutorial } = useGame();

  if (!showTutorial) return null;

  const tutorialSteps = [
    {
      icon: '📋',
      title: '接受订单',
      description: '查看顾客的香水订单，选择你想要完成的订单接受。订单有截止日期，逾期会失败扣声望。'
    },
    {
      icon: '🌸',
      title: '管理香料',
      description: '购买和出售各种香料。完成订单会消耗对应的香料，注意库存管理。前调、中调、基调各有特色。'
    },
    {
      icon: '👥',
      title: '维护关系',
      description: '完成特定客户的订单可以提升好感度。高好感度是达成某些结局的必要条件。'
    },
    {
      icon: '🎲',
      title: '应对事件',
      description: '游戏过程中会遇到各种随机事件，你的选择会影响资源和关系，谨慎决策！'
    },
    {
      icon: '⏰',
      title: '推进时间',
      description: '点击"下一阶段"按钮来推进游戏时间。每天有5个阶段，共10天。精力会随时间恢复。'
    },
    {
      icon: '💾',
      title: '存档管理',
      description: '游戏每30秒自动保存。你也可以手动存档，随时读取或删除存档记录。'
    }
  ];

  return (
    <div className="modal-overlay" onClick={() => completeTutorial()}>
      <div className="modal-content" onClick={e => e.stopPropagation()}>
        <h2 className="modal-title">🎮 游戏教程</h2>
        <div className="tutorial-steps">
          {tutorialSteps.map((step, index) => (
            <div key={index} className="tutorial-step">
              <div className="tutorial-icon">{step.icon}</div>
              <div className="tutorial-text">
                <h4>{step.title}</h4>
                <p>{step.description}</p>
              </div>
            </div>
          ))}
        </div>
        <div style={{ textAlign: 'center' }}>
          <button className="btn btn-primary btn-lg" onClick={() => completeTutorial()}>
            开始游戏！
          </button>
          <p style={{ fontSize: '0.85rem', opacity: 0.7, marginTop: '1rem' }}>
            教程完成后不会再次显示，可通过右上角"帮助"随时查看
          </p>
        </div>
      </div>
    </div>
  );
};

export default TutorialModal;
