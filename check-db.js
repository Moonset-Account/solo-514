const { PrismaClient } = require('@prisma/client');
const crypto = require('crypto');

function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

const prisma = new PrismaClient();

async function main() {
  console.log('Checking users...');
  const users = await prisma.user.findMany();
  console.log('Users found:', users.length);
  
  for (const user of users) {
    console.log(`- ${user.email}: role=${user.role}, active=${user.active}`);
    console.log(`  password hash: ${user.password}`);
  }
  
  console.log('\nExpected hash for admin123:', hashPassword('admin123'));
  console.log('Expected hash for view123:', hashPassword('view123'));
  
  await prisma.$disconnect();
}

main().catch(console.error);
