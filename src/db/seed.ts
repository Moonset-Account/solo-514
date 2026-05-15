import { db } from './index';
import { users, screeningRules } from './schema';
import { v4 as uuidv4 } from 'uuid';

async function seed() {
  console.log('开始数据库种子数据初始化...');

  await db.insert(users).values([
    {
      id: uuidv4(),
      username: 'admin',
      name: '系统管理员',
      role: 'ADMIN',
    },
    {
      id: uuidv4(),
      username: 'reviewer1',
      name: '审核员张三',
      role: 'REVIEWER',
    },
    {
      id: uuidv4(),
      username: 'reviewer2',
      name: '审核员李四',
      role: 'REVIEWER',
    },
    {
      id: uuidv4(),
      username: 'applicant1',
      name: '申请人王五',
      role: 'APPLICANT',
    },
    {
      id: uuidv4(),
      username: 'auditor1',
      name: '审计员赵六',
      role: 'AUDITOR',
    },
  ]);

  console.log('✅ 用户数据插入完成');

  await db.insert(screeningRules).values([
    {
      id: uuidv4(),
      ruleName: '高风险器械检测',
      ruleDescription: '当器械类型为植入式器械时，标记为高风险',
      ruleType: 'RISK_DETECTION',
      condition: JSON.stringify({ field: 'deviceType', operator: 'contains', value: '植入' }),
      action: JSON.stringify({ riskLevel: 'HIGH', priority: 80, tag: '高风险器械' }),
      priority: 100,
      isActive: 1,
    },
    {
      id: uuidv4(),
      ruleName: '三类器械优先处理',
      ruleDescription: '三类医疗器械申请提高优先级',
      ruleType: 'PRIORITY_SETTING',
      condition: JSON.stringify({ field: 'deviceType', operator: 'contains', value: '三类' }),
      action: JSON.stringify({ riskLevel: 'HIGH', priority: 90, tag: '三类器械' }),
      priority: 90,
    },
    {
      id: uuidv4(),
      ruleName: '紧急通道申请',
      ruleDescription: '通过紧急通道提交的申请优先级最高',
      ruleType: 'PRIORITY_SETTING',
      condition: JSON.stringify({ field: 'sourceChannel', operator: 'equals', value: '紧急通道' }),
      action: JSON.stringify({ riskLevel: 'CRITICAL', priority: 100, tag: '紧急申请' }),
      priority: 100,
    },
    {
      id: uuidv4(),
      ruleName: '体外诊断试剂检测',
      ruleDescription: '体外诊断试剂需要额外审核',
      ruleType: 'RISK_DETECTION',
      condition: JSON.stringify({ field: 'deviceType', operator: 'contains', value: '诊断试剂' }),
      action: JSON.stringify({ riskLevel: 'MEDIUM', priority: 60, tag: '诊断试剂' }),
      priority: 80,
    },
    {
      id: uuidv4(),
      ruleName: '新材料检测',
      ruleDescription: '使用新材料的器械需要重点关注',
      ruleType: 'RISK_DETECTION',
      condition: JSON.stringify({ field: 'deviceName', operator: 'contains', value: '新材料' }),
      action: JSON.stringify({ riskLevel: 'HIGH', priority: 70, tag: '新材料' }),
      priority: 70,
    },
  ]);

  console.log('✅ 筛查规则数据插入完成');
  console.log('🎉 所有种子数据初始化完成！');
}

seed().catch((error) => {
  console.error('❌ 种子数据初始化失败:', error);
  process.exit(1);
});
