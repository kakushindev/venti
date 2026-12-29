import process from "node:process";
import type { NodeOption } from "shoukaku";

export const devs: string[] = JSON.parse(process.env.CONFIG_DEVS || "[]") as string[];
export const devGuilds = JSON.parse(process.env.CONFIG_DEV_GUILDS || "[]") as string[];
export const isDev = process.env.NODE_ENV === "DEVELOPMENT";
export const prefix = process.env.CONFIG_PREFIX;
/** Whether Discord lets the bot read messages. Without it, only slash commands, the player and mentions work. */
export const hasMessageContent = process.env.CONFIG_MESSAGE_CONTENT !== "false";
export const deleteQueueTimeout = Number(process.env.CONFIG_DELETE_QUEUE_TIMEOUT) * 1_000;
export const lavalinkRest: { host?: string; auth?: string } = JSON.parse(process.env.LAVALINK_REST || "{}") as { host?: string; auth?: string };
export const lavalink = {
    servers: JSON.parse(process.env.LAVALINK_NODES ?? "[]") as NodeOption[],
    // Shoukaku takes every duration in seconds
    options: {
        moveOnDisconnect: false,
        reconnectTries: 3,
        reconnectInterval: 60,
        restTimeout: 10,
        resume: true,
        resumeTimeout: 30
    }
};

if (typeof process.env.CONFIG_PREFIX !== "string") throw new Error("CONFIG_PREFIX must be a string");
if (typeof process.env.CONFIG_DELETE_QUEUE_TIMEOUT !== "string" || Number.isNaN(deleteQueueTimeout) || deleteQueueTimeout < 1) {
    throw new Error("CONFIG_DELETE_QUEUE_TIMEOUT must be a number");
}
if (typeof process.env.NODE_ENV !== "string" || !["DEVELOPMENT", "PRODUCTION"].includes(process.env.NODE_ENV)) {
    throw new Error("NODE_ENV must be a either DEVELOPMENT or PRODUCTION");
}
if (typeof process.env.LAVALINK_NODES !== "string") throw new Error('LAVALINK_NODES must be an array string ("[]")');
if (typeof process.env.LAVALINK_REST !== "string") throw new Error('LAVALINK_REST must be an object string ("{}")');
