import swaggerJsdoc from 'swagger-jsdoc';
import { swaggerOptions } from '../src/config/swagger';

console.log('🔍 正在验证Swagger OpenAPI Spec...\n');

try {
  const specs = swaggerJsdoc(swaggerOptions) as any;
  
  console.log('✅ Swagger Spec 生成成功!\n');
  
  const paths = Object.keys(specs.paths || {});
  console.log(`📊 共发现 ${paths.length} 个API端点:\n`);
  
  // 按路径分组统计
  const groupedPaths: Record<string, string[]> = {};
  paths.forEach(path => {
    const group = path.split('/').slice(0, 3).join('/') || 'other';
    if (!groupedPaths[group]) groupedPaths[group] = [];
    groupedPaths[group].push(path);
  });
  
  Object.entries(groupedPaths).forEach(([group, groupPaths]) => {
    console.log(`📁 ${group} (${groupPaths.length}个):`);
    groupPaths.forEach(p => {
      const methods = Object.keys(specs.paths[p]);
      console.log(`   ${methods.join(', ').toUpperCase()} ${p}`);
    });
    console.log('');
  });
  
  // 检查 /api/topics 相关的接口
  const topicPaths = paths.filter(p => p.startsWith('/api/topics'));
  console.log(`📚 /api/topics 相关接口统计: ${topicPaths.length}个`);
  
  // 列出关键接口检查
  const requiredPaths = [
    '/api/topics POST',
    '/api/topics GET',
    '/api/topics/{id} GET',
    '/api/topics/{id} PUT',
    '/api/topics/{id}/submit POST',
    '/api/topics/rules GET',
    '/api/topics/{topicId}/screen POST',
    '/api/topics/{topicId}/claim POST',
    '/api/topics/{topicId}/release POST',
    '/api/topics/{topicId}/review POST',
    '/api/topics/{topicId}/approve POST',
    '/api/topics/{topicId}/reject POST',
    '/api/topics/{topicId}/review-history GET',
    '/api/topics/batch/delete POST',
    '/api/topics/{topicId}/attachments POST',
    '/api/topics/attachments/{id} DELETE',
  ];
  
  console.log('\n✅ 关键接口覆盖检查:');
  let allFound = true;
  
  requiredPaths.forEach(req => {
    const [method, ...pathParts] = req.split(' ').reverse();
    const path = pathParts.reverse().join(' ');
    const normalizedPath = path.replace(/\{/g, '{');
    
    const found = paths.some(p => {
      if (p !== normalizedPath) return false;
      return Object.keys(specs.paths[p]).includes(method.toLowerCase());
    });
    
    if (found) {
      console.log(`   ✅ ${req}`);
    } else {
      console.log(`   ❌ ${req} - 未找到`);
      allFound = false;
    }
  });
  
  console.log('\n' + '='.repeat(60));
  if (allFound) {
    console.log('🎉 所有关键接口Swagger文档已覆盖!');
    process.exit(0);
  } else {
    console.log('⚠️ 部分接口Swagger文档缺失，请检查!');
    process.exit(1);
  }
  
} catch (error) {
  console.error('❌ Swagger Spec 生成失败:', error);
  process.exit(1);
}
