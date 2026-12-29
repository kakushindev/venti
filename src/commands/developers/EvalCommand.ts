import { Buffer } from "node:buffer";
import { inspect } from "util";
import { ApplyOptions } from "@sapphire/decorators";
import { Command } from "@sapphire/framework";
import type { CommandOptions, Args } from "@sapphire/framework";
import { reply } from "@sapphire/plugin-editable-commands";
import type { Message } from "discord.js";
import { codeBlock } from "discord.js";
import { Util } from "../../utils/Util.js";

@ApplyOptions<CommandOptions>({
    aliases: [],
    name: "eval",
    quotes: [],
    description: "owo whats this",
    preconditions: ["ownerOnly"],
    requiredClientPermissions: ["SendMessages", "EmbedLinks"]
})
export class EvalCommand extends Command {
    public async messageRun(message: Message, args: Args): Promise<any> {
        const msg = message;
        const userArgument = await args.restResult("string");
        const code = userArgument.unwrapOr(null);
        if (!code) return reply(message, { embeds: [Util.createEmbed("error", "Give me some code to run.", true)] });
        try {
            // oxlint-disable-next-line no-eval -- this is the purpose of the command, only owners can use it
            let { evaled } = await EvalCommand.parseEval(eval(code));
            if (typeof evaled !== "string") evaled = inspect(evaled, { depth: 0 });
            await reply(msg, { content: this.format(evaled) });
        } catch (error) {
            await reply(msg, { content: this.format(String(error)) });
        }

        return null;
    }

    /** Hides the bot token, and keeps the output inside a single code block and message. */
    private format(output: string): string {
        const zeroWidthSpace = String.fromCodePoint(8_203);
        return codeBlock("js", output.replaceAll(this.container.client.token!, "[Censored]").slice(0, 1_800).replaceAll("```", `\`${zeroWidthSpace}\`\``));
    }

    public static parseType(input: unknown): string {
        if (input instanceof Buffer) {
            let length = Math.round(input.length / 1_024 / 1_024);
            let ic = "MB";
            if (!length) {
                length = Math.round(input.length / 1_024);
                ic = "KB";
            }
            if (!length) {
                length = Math.round(input.length);
                ic = "Bytes";
            }
            return `Buffer (${length} ${ic})`;
        }
        return input === null || input === undefined ? "Void" : input.constructor.name;
    }

    public static async parseEval(input: any): Promise<{ evaled: string; type: string }> {
        const isPromise = input instanceof Promise && typeof input.then === "function" && typeof input.catch === "function";
        if (isPromise) {
            input = await input;
            return {
                evaled: input,
                type: `Promise<${EvalCommand.parseType(input)}>`
            };
        }
        return {
            evaled: input,
            type: EvalCommand.parseType(input)
        };
    }
}
