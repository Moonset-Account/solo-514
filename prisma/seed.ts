import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('开始种子数据...');

  const users = [
    { username: 'admin', password: 'admin123', name: '系统管理员', role: 'ADMIN' },
    { username: 'doctor1', password: 'doctor123', name: '张医生', role: 'DOCTOR' },
    { username: 'nurse1', password: 'nurse123', name: '李护士', role: 'NURSE' },
    { username: 'receptionist1', password: 'reception123', name: '王前台', role: 'RECEPTIONIST' },
  ];

  for (const user of users) {
    await prisma.user.upsert({
      where: { username: user.username },
      update: {},
      create: user,
    });
  }

  const patients = [
    { patientNo: 'P001', name: '张三', phone: '13800138001', gender: '男', status: 'ACTIVE', tags: JSON.stringify(['洗牙', '复诊']) },
    { patientNo: 'P002', name: '李四', phone: '13800138002', gender: '男', status: 'ACTIVE', tags: JSON.stringify(['补牙', '新患者']) },
    { patientNo: 'P003', name: '王五', phone: '13800138003', gender: '女', status: 'ACTIVE', tags: JSON.stringify(['正畸', 'VIP']) },
    { patientNo: 'P004', name: '赵六', phone: '13800138004', gender: '女', status: 'INACTIVE', tags: JSON.stringify(['拔牙']) },
  ];

  for (const patient of patients) {
    await prisma.patient.upsert({
      where: { patientNo: patient.patientNo },
      update: {},
      create: patient,
    });
  }

  const timeWindows = [
    { name: '工作日上午', description: '周一至周五 9:00-12:00', dayOfWeek: JSON.stringify([1, 2, 3, 4, 5]), startTime: '09:00', endTime: '12:00', isActive: true },
    { name: '工作日下午', description: '周一至周五 14:00-18:00', dayOfWeek: JSON.stringify([1, 2, 3, 4, 5]), startTime: '14:00', endTime: '18:00', isActive: true },
    { name: '周六上午', description: '周六 9:00-12:00', dayOfWeek: JSON.stringify([6]), startTime: '09:00', endTime: '12:00', isActive: true },
  ];

  for (const tw of timeWindows) {
    await prisma.timeWindow.create({ data: tw });
  }

  const templates = [
    { name: '复诊提醒', version: 'v1.0', type: 'REMINDER', channel: 'SMS', content: '【口腔诊所】尊敬的{{patient.name}}，您预约的复诊时间即将到来，请准时就诊。如有问题请联系：123456789', variables: JSON.stringify({}), status: 'ACTIVE', isDefault: true },
    { name: '预约确认', version: 'v1.0', type: 'CONFIRMATION', channel: 'SMS', content: '【口腔诊所】尊敬的{{patient.name}}，您已成功预约{{followUp.title}}，预约时间：{{followUp.scheduledAt}}', variables: JSON.stringify({}), status: 'ACTIVE', isDefault: true },
    { name: '术后关怀', version: 'v1.0', type: 'FOLLOW_UP', channel: 'WECHAT', content: '尊敬的{{patient.name}}，您的治疗已完成，请按照医嘱注意口腔护理。如有不适请及时联系我们。', variables: JSON.stringify({}), status: 'ACTIVE', isDefault: false },
    { name: '节日祝福', version: 'v1.0', type: 'GREETING', channel: 'APP', content: '【口腔诊所】尊敬的{{patient.name}}，祝您节日快乐，身体健康！', variables: JSON.stringify({}), status: 'DRAFT', isDefault: false },
  ];

  for (const template of templates) {
    await prisma.notificationTemplate.create({ data: template });
  }

  const silentRules = [
    { name: '夜间免打扰', description: '默认夜间静默规则', startTime: '22:00', endTime: '08:00', reason: '夜间休息时间', isActive: true },
  ];

  for (const rule of silentRules) {
    await prisma.silentRule.create({ data: rule });
  }

  const frequencyControls = [
    { name: '每日限制', description: '每个患者每天最多发送3条通知', scope: 'PATIENT_DAILY', limit: 3, period: 'DAILY', isActive: true },
    { name: '每周限制', description: '每个患者每周最多发送10条通知', scope: 'PATIENT_WEEKLY', limit: 10, period: 'WEEKLY', isActive: true },
  ];

  for (const fc of frequencyControls) {
    await prisma.frequencyControl.create({ data: fc });
  }

  console.log('种子数据完成!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
