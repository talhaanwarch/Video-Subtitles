import prisma from '../lib/prisma.js';
import { UserTier } from '@prisma/client';

async function migrateUserQuotas() {
  console.log('Starting user quota migration...');

  // Find all users without UserQuota records
  const usersWithoutQuotas = await prisma.user.findMany({
    where: {
      userQuota: null
    }
  });

  console.log(`Found ${usersWithoutQuotas.length} users without quota records`);

  // Create UserQuota records for users without them
  for (const user of usersWithoutQuotas) {
    await prisma.userQuota.create({
      data: {
        userId: user.id,
        tier: UserTier.FREE,
        monthlyVideosUsed: 0,
        monthlyAudiosUsed: 0,
      }
    });
    console.log(`Created UserQuota record for user: ${user.email}`);
  }

  console.log('User quota migration completed.');
}

migrateUserQuotas()
  .catch((e) => {
    console.error('Migration failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });