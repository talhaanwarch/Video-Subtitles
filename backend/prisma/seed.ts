import { PrismaClient, UserTier } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding initial quota data...')

  // Seed quota definitions
  const quotas = [
    {
      tier: UserTier.FREE,
      maxVideosPerMonth: 25,
      maxDurationPerVideo: 15 * 60, // 15 minutes in seconds
      customModel: false,
    },
    {
      tier: UserTier.STANDARD,
      maxVideosPerMonth: 50,
      maxDurationPerVideo: 40 * 60, // 40 minutes in seconds
      customModel: false,
    },
    {
      tier: UserTier.PREMIUM,
      maxVideosPerMonth: 60,
      maxDurationPerVideo: 60 * 60, // 60 minutes in seconds
      customModel: false,
    },
    {
      tier: UserTier.ENTERPRISE,
      maxVideosPerMonth: 999999, // Unlimited (practically)
      maxDurationPerVideo: 150 * 60, // 2.5 hours in seconds
      customModel: true,
    },
  ]

  for (const quota of quotas) {
    await prisma.quota.upsert({
      where: { tier: quota.tier },
      update: quota,
      create: quota,
    })
  }

  console.log('Quota seeding completed.')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })