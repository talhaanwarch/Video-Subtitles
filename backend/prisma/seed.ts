import { PrismaClient, UserTier } from '@prisma/client'

const prisma = new PrismaClient()

async function main() {
  console.log('Seeding initial quota data...')

  // Seed quota definitions with tier features
  const quotas = [
    {
      tier: UserTier.FREE,
      maxVideosPerMonth: 25,
      maxDurationPerVideo: 15 * 60, // 15 minutes in seconds
      maxAudiosPerMonth: 50,
      maxDurationPerAudio: 20 * 60, // 20 minutes in seconds
      customModel: false,
      tierFeatures: {
        features: {
          audio: {
            separation: {
              enabled: false
            }
          },
          asr: {
            backends: ["groq_whisper"],
          },
          llm: {
            backends: ["groq"],
            models: ["gpt-3.5-turbo"],
            enhancer: {
              enabled: true
            },
            translator: {
              enabled: true
            }
          }
        }
      }
    },
    {
      tier: UserTier.STANDARD,
      maxVideosPerMonth: 50,
      maxDurationPerVideo: 30 * 60, // 30 minutes in seconds
      maxAudiosPerMonth: 100,
      maxDurationPerAudio: 30 * 60, // 30 minutes in seconds
      customModel: false,
      tierFeatures: {
        features: {
          audio: {
            separation: {
              enabled: true
            }
          },
          asr: {
            backends: ["local_whisper", "assemblyai", "groq_whisper"],
            whisper_models: ["base", "small", "medium"]
          },
          llm: {
            backends: ["groq", "openai"],
            models: ["gpt-3.5-turbo", "gpt-4"],
            enhancer: {
              enabled: true
            },
            translator: {
              enabled: true
            }
          }
        }
      }
    },
    {
      tier: UserTier.PREMIUM,
      maxVideosPerMonth: 100,
      maxDurationPerVideo: 60 * 60, // 60 minutes in seconds
      maxAudiosPerMonth: 250,
      maxDurationPerAudio: 60 * 60, // 60 minutes in seconds
      customModel: false,
      tierFeatures: {
        features: {
          audio: {
            separation: {
              enabled: true
            }
          },
          asr: {
            backends: ["local_whisper", "assemblyai", "groq_whisper"],
            whisper_models: ["base", "small", "medium", "large-v3"]
          },
          llm: {
            backends: ["groq", "openai", "openrouter"],
            models: ["gpt-3.5-turbo", "gpt-4", "llama-3.1-70b"],
            enhancer: {
              enabled: true
            },
            translator: {
              enabled: true
            }
          }
        }
      }
    },
    {
      tier: UserTier.ENTERPRISE,
      maxVideosPerMonth: 500,
      maxDurationPerVideo: 150 * 60, // 150 minutes in seconds
      maxAudiosPerMonth: 500,
      maxDurationPerAudio: 150 * 60, // 150 minutes in seconds
      customModel: true,
      tierFeatures: {
        features: {
          audio: {
            separation: {
              enabled: true
            }
          },
          asr: {
            backends: ["local_whisper", "assemblyai", "groq_whisper"],
            whisper_models: ["base", "small", "medium", "large-v3"]
          },
          llm: {
            backends: ["groq", "openai", "openrouter"],
            models: ["gpt-3.5-turbo", "gpt-4", "llama-3.1-70b", "claude-3"],
            enhancer: {
              enabled: true
            },
            translator: {
              enabled: true
            }
          }
        }
      }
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