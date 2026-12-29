// Sapphire Plugins
import "@sapphire/plugin-editable-commands/register";
import "@kakushin/pino-logger/register";

import process from "node:process";
import { BucketScope } from "@sapphire/framework";
import "dotenv/config";
import { IntentsBitField } from "discord.js";
import { devs, hasMessageContent, isDev, prefix } from "./config.js";
import { Venti } from "./structures/Venti.js";

const client = new Venti({
    intents: [
        IntentsBitField.Flags.Guilds,
        IntentsBitField.Flags.GuildMessages,
        ...(hasMessageContent ? [IntentsBitField.Flags.MessageContent] : []),
        IntentsBitField.Flags.GuildVoiceStates
    ],
    loadMessageCommandListeners: true,
    fetchPrefix: () => prefix,
    defaultCooldown: {
        delay: 10_000,
        filteredUsers: devs,
        limit: 2,
        scope: BucketScope.Channel
    },
    logger: {
        pino: {
            name: "venti",
            timestamp: true,
            // The body of a failed reply can quote what someone searched for
            redact: ["err.requestBody"],
            level: isDev ? "debug" : "info",
            transport: {
                targets: [{ target: "pino-pretty", level: isDev ? "debug" : "info", options: { translateTime: "SYS:yyyy-mm-dd HH:MM:ss.l o" } }]
            }
        }
    }
});

process.on("unhandledRejection", e => {
    client.logger.error(e);
});

process.on("uncaughtException", e => {
    client.logger.fatal(e);
    process.exit(1);
});

await client.login(process.env.DISCORD_TOKEN).catch((error: unknown) => client.logger.error(error));
