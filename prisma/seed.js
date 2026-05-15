"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const client_1 = require("@prisma/client");
const enums_1 = require("../src/types/enums");
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const prisma = new client_1.PrismaClient();
async function main() {
    console.log('开始种子数据...');
    const hashedPassword = await bcryptjs_1.default.hash('password123', 10);
    const users = await Promise.all([
        prisma.user.upsert({
            where: { username: 'admin' },
            update: {},
            create: {
                username: 'admin',
                email: 'admin@example.com',
                password: hashedPassword,
                role: enums_1.UserRole.ADMIN
            }
        }),
        prisma.user.upsert({
            where: { username: 'screener' },
            update: {},
            create: {
                username: 'screener',
                email: 'screener@example.com',
                password: hashedPassword,
                role: enums_1.UserRole.SCREENER
            }
        }),
        prisma.user.upsert({
            where: { username: 'reviewer' },
            update: {},
            create: {
                username: 'reviewer',
                email: 'reviewer@example.com',
                password: hashedPassword,
                role: enums_1.UserRole.REVIEWER
            }
        }),
        prisma.user.upsert({
            where: { username: 'applicant' },
            update: {},
            create: {
                username: 'applicant',
                email: 'applicant@example.com',
                password: hashedPassword,
                role: enums_1.UserRole.APPLICANT
            }
        })
    ]);
    console.log('创建用户:', users.map(u => u.username));
    const channels = await Promise.all([
        prisma.channel.upsert({
            where: { name: '直接投稿' },
            update: {},
            create: { name: '直接投稿', description: '作者直接投稿' }
        }),
        prisma.channel.upsert({
            where: { name: '代理投稿' },
            update: {},
            create: { name: '代理投稿', description: '通过代理投稿' }
        }),
        prisma.channel.upsert({
            where: { name: '合作渠道' },
            update: {},
            create: { name: '合作渠道', description: '合作出版社渠道' }
        })
    ]);
    console.log('创建渠道:', channels.map(c => c.name));
    const rules = await Promise.all([
        prisma.rule.upsert({
            where: { name: '字数少于1000字' },
            update: {},
            create: {
                name: '字数少于1000字',
                conditionType: 'WORD_COUNT_MIN',
                conditionValue: '1000',
                riskTag: '字数不足',
                riskLevel: enums_1.RiskLevel.LOW,
                priorityBoost: 0
            }
        }),
        prisma.rule.upsert({
            where: { name: '字数超过10万字' },
            update: {},
            create: {
                name: '字数超过10万字',
                conditionType: 'WORD_COUNT_MAX',
                conditionValue: '100000',
                riskTag: '字数过多',
                riskLevel: enums_1.RiskLevel.MEDIUM,
                priorityBoost: 0
            }
        }),
        prisma.rule.upsert({
            where: { name: '敏感关键词检测' },
            update: {},
            create: {
                name: '敏感关键词检测',
                conditionType: 'TITLE_CONTAINS',
                conditionValue: '敏感',
                riskTag: '敏感内容',
                riskLevel: enums_1.RiskLevel.HIGH,
                priorityBoost: 1
            }
        })
    ]);
    console.log('创建规则:', rules.map(r => r.name));
    const topics = await Promise.all([
        prisma.topic.upsert({
            where: { idempotencyKey: 'seed-topic-1' },
            update: {},
            create: {
                title: '人工智能在出版行业的应用',
                description: '探讨AI技术如何改变传统出版流程，包括智能校对、内容推荐等方面',
                author: '张三',
                wordCount: 8500,
                category: '科技',
                idempotencyKey: 'seed-topic-1',
                channelId: channels[0].id,
                submittedById: users[3].id
            }
        }),
        prisma.topic.upsert({
            where: { idempotencyKey: 'seed-topic-2' },
            update: {},
            create: {
                title: '现代文学创作趋势分析',
                description: '分析当前文学市场的热点题材和读者偏好变化',
                author: '李四',
                wordCount: 5200,
                category: '文学',
                idempotencyKey: 'seed-topic-2',
                channelId: channels[1].id,
                submittedById: users[3].id
            }
        }),
        prisma.topic.upsert({
            where: { idempotencyKey: 'seed-topic-3' },
            update: {},
            create: {
                title: '少儿教育类图书市场研究',
                description: '深入研究少儿图书市场的发展现状和未来趋势',
                author: '王五',
                wordCount: 12000,
                category: '教育',
                idempotencyKey: 'seed-topic-3',
                channelId: channels[2].id,
                submittedById: users[3].id
            }
        })
    ]);
    console.log('创建选题:', topics.map(t => t.title));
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
//# sourceMappingURL=seed.js.map