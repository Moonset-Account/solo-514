import { v4 as uuidv4 } from 'uuid';
import { db } from './index';
import { users, elders, familyMembers, timeWindows, notificationTemplates, frequencyPolicies, silenceRules, visitAppointments, followUpPlans } from './schema';

async function seed() {
  console.log('开始初始化种子数据...');

  const adminId = uuidv4();
  await db.insert(users).values([
    { id: adminId, username: 'admin', password: 'admin123', role: 'admin', name: '系统管理员', email: 'admin@eldercare.com', phone: '13800138000' },
    { id: uuidv4(), username: 'staff1', password: 'staff123', role: 'staff', name: '工作人员张三', email: 'staff1@eldercare.com', phone: '13800138001' },
    { id: uuidv4(), username: 'nurse1', password: 'nurse123', role: 'nurse', name: '护士李四', email: 'nurse1@eldercare.com', phone: '13800138002' },
  ]);
  console.log('用户数据已初始化');

  const elderIds = [uuidv4(), uuidv4(), uuidv4()];
  await db.insert(elders).values([
    { id: elderIds[0], name: '王爷爷', gender: 'male', roomNumber: '101', bedNumber: 'A', healthStatus: '良好', emergencyContact: '王家属', emergencyPhone: '13900139001' },
    { id: elderIds[1], name: '李奶奶', gender: 'female', roomNumber: '102', bedNumber: 'B', healthStatus: '一般', emergencyContact: '李家属', emergencyPhone: '13900139002' },
    { id: elderIds[2], name: '张爷爷', gender: 'male', roomNumber: '201', bedNumber: 'A', healthStatus: '需要关注', emergencyContact: '张家属', emergencyPhone: '13900139003' },
  ]);
  console.log('老人数据已初始化');

  const familyMemberId1 = uuidv4();
  await db.insert(familyMembers).values([
    { id: familyMemberId1, elderId: elderIds[0], name: '王小明', relation: '孙子', phone: '13900139101', isPrimaryContact: true, notificationPreference: 'sms' },
    { id: uuidv4(), elderId: elderIds[0], name: '王芳', relation: '女儿', phone: '13900139102', isPrimaryContact: false, notificationPreference: 'both' },
    { id: uuidv4(), elderId: elderIds[1], name: '李华', relation: '儿子', phone: '13900139201', email: 'lihua@example.com', isPrimaryContact: true, notificationPreference: 'email' },
  ]);
  console.log('家属数据已初始化');

  const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const timeWindowValues = [];
  for (let i = 1; i <= 6; i++) {
    timeWindowValues.push({
      id: uuidv4(),
      name: `${weekDays[i]}上午探视`,
      dayOfWeek: i,
      startTime: '09:00',
      endTime: '12:00',
      maxVisitors: 15,
      isActive: true,
    });
    timeWindowValues.push({
      id: uuidv4(),
      name: `${weekDays[i]}下午探视`,
      dayOfWeek: i,
      startTime: '14:00',
      endTime: '17:00',
      maxVisitors: 10,
      isActive: true,
    });
  }
  await db.insert(timeWindows).values(timeWindowValues);
  console.log('时间窗数据已初始化');

  const templateIds = [uuidv4(), uuidv4(), uuidv4()];
  await db.insert(notificationTemplates).values([
    {
      id: templateIds[0],
      name: '探视预约确认',
      type: 'appointment_confirmed',
      channel: 'sms',
      content: '尊敬的{{familyMemberName}}，您预约的{{elderName}}探视时间为{{date}} {{time}}，请准时到达。',
      createdBy: adminId,
    },
    {
      id: templateIds[1],
      name: '探视提醒',
      type: 'visit_reminder',
      channel: 'sms',
      content: '【提醒】尊敬的{{familyMemberName}}，明天您有{{elderName}}的探视预约，请准时参加。',
      createdBy: adminId,
    },
    {
      id: templateIds[2],
      name: '预约取消通知',
      type: 'appointment_cancelled',
      channel: 'sms',
      content: '尊敬的{{familyMemberName}}，您预约的{{elderName}}探视已取消，如有疑问请联系我们。',
      createdBy: adminId,
    },
  ]);
  console.log('通知模板数据已初始化');

  await db.insert(frequencyPolicies).values([
    { id: uuidv4(), name: '短信每日限制', channel: 'sms', maxPerHour: 5, maxPerDay: 10, isActive: true, createdBy: adminId },
    { id: uuidv4(), name: '邮件每日限制', channel: 'email', maxPerHour: 20, maxPerDay: 50, isActive: true, createdBy: adminId },
    { id: uuidv4(), name: '全局限制', channel: 'all', maxPerHour: 10, maxPerDay: 20, isActive: true, createdBy: adminId },
  ]);
  console.log('频控策略数据已初始化');

  await db.insert(silenceRules).values([
    { id: uuidv4(), name: '夜间静默', startTime: '22:00', endTime: '08:00', daysOfWeek: [0, 1, 2, 3, 4, 5, 6], isActive: true, createdBy: adminId },
    { id: uuidv4(), name: '午休时间', startTime: '12:00', endTime: '14:00', daysOfWeek: [1, 2, 3, 4, 5], isActive: true, createdBy: adminId },
  ]);
  console.log('静默规则数据已初始化');

  const appointmentId = uuidv4();
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  await db.insert(visitAppointments).values({
    id: appointmentId,
    elderId: elderIds[0],
    familyMemberId: familyMemberId1,
    plannedDate: tomorrow,
    startTime: '09:30',
    endTime: '10:30',
    visitorCount: 2,
    visitType: 'in_person',
    status: 'confirmed',
    createdBy: adminId,
  });
  console.log('预约数据已初始化');

  const nextHour = new Date();
  nextHour.setHours(nextHour.getHours() + 1);
  await db.insert(followUpPlans).values({
    id: uuidv4(),
    elderId: elderIds[0],
    templateId: templateIds[1],
    planType: 'visit_reminder',
    frequency: 'daily',
    startDate: new Date(),
    nextRunTime: nextHour,
    status: 'active',
    createdBy: adminId,
  });
  console.log('跟进计划数据已初始化');

  console.log('所有种子数据初始化完成！');
  console.log('\n默认账号：');
  console.log('管理员: admin / admin123');
  console.log('工作人员: staff1 / staff123');
  console.log('护士: nurse1 / nurse123');
}

seed().catch((err) => {
  console.error('种子数据初始化失败:', err);
  process.exit(1);
});
