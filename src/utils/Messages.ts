import { setTimeout } from "node:timers";
import { container } from "@sapphire/framework";
import type { Message, Snowflake, TextBasedChannel } from "discord.js";
import { DiscordAPIError, RESTJSONErrorCodes } from "discord.js";

const EXPIRE_AFTER = 5_000;

/** Whether Discord confirmed the resource does not exist, as opposed to an outage or a missing permission. */
export function isUnknown(error: unknown): boolean {
    return error instanceof DiscordAPIError && (error.code === RESTJSONErrorCodes.UnknownMessage || error.code === RESTJSONErrorCodes.UnknownChannel);
}

/**
 * Reads a message from the REST API, skipping the cache which may still hold a deleted message.
 * Resolves to null only when Discord confirms it is gone, any other failure is thrown.
 */
export async function fetchMessage(channel: TextBasedChannel, id: Snowflake): Promise<Message | null> {
    try {
        return await channel.messages.fetch({ message: id, force: true });
    } catch (error) {
        if (isUnknown(error)) return null;
        throw error;
    }
}

/** Deletes a message by its ID in a single request. A message that is already gone counts as deleted. */
export async function deleteMessage(channel: TextBasedChannel, id: Snowflake): Promise<void> {
    try {
        await channel.messages.delete(id);
    } catch (error) {
        if (!isUnknown(error)) container.logger.error(error);
    }
}

/** Deletes a message after a few seconds, used to keep the requester channel clean. */
export function expireMessage(message: Message, after = EXPIRE_AFTER): void {
    setTimeout(() => void deleteMessage(message.channel, message.id), after);
}
