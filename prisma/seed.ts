import "dotenv/config";
import { hash } from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

function getRequiredEnv(key: "DATABASE_URL" | "ADMIN_EMAIL" | "ADMIN_PASS"): string {
  const value = process.env[key]?.trim();
  if (!value) {
    throw new Error(`${key} must be set in .env before running the seed script.`);
  }
  return value;
}

async function main() {
  const databaseUrl = getRequiredEnv("DATABASE_URL");
  const adminEmail = getRequiredEnv("ADMIN_EMAIL").toLowerCase();
  const adminPass = getRequiredEnv("ADMIN_PASS");

  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: databaseUrl }),
  });

  try {
    const passwordHash = await hash(adminPass, 12);

    const admin = await prisma.user.upsert({
      where: { email: adminEmail },
      update: {
        name: "Najm Admin",
        passwordHash,
        role: "ADMIN",
        emailVerified: new Date(),
      },
      create: {
        name: "Najm Admin",
        email: adminEmail,
        passwordHash,
        role: "ADMIN",
        emailVerified: new Date(),
      },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    console.log(`Seeded admin user: ${admin.email} (${admin.role}, id=${admin.id})`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error) => {
  console.error("Failed to seed admin credentials:", error);
  process.exit(1);
});
