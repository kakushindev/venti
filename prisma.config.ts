import process from "node:process";
import "dotenv/config";
import { defineConfig, postgres15, postgresDriver, prisma7Schema } from "@prisma/orm-postgres/config";
import { definePrismaConfig } from "prisma/config";

export default definePrismaConfig({
    orm: defineConfig({
        contract: prisma7Schema("prisma/schema.prisma", {
            // The oldest PostgreSQL version the bot has to run on
            requiredCapabilities: [...postgres15, ...postgresDriver]
        }),
        output: "src/prisma",
        db: { connection: process.env.DATABASE_URL }
    })
});
