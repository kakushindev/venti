import { ApplyOptions } from "@sapphire/decorators";
import type { Command } from "@sapphire/framework";
import { escapeMarkdown } from "discord.js";
import { RestError } from "shoukaku";
import type { VentiContext } from "../../structures/CommandContext.js";
import { VentiMessageContext } from "../../structures/CommandContext.js";
import type { Dispatcher } from "../../structures/Dispatcher.js";
import { PlayerCommand } from "../../structures/VentiCommand.js";
import type { Lyrics, VentiRest } from "../../structures/VentiRest.js";
import { expireMessage } from "../../utils/Messages.js";
import { Util } from "../../utils/Util.js";

const LYRICS_LIFETIME = 180_000;

@ApplyOptions<Command.Options>({
    aliases: [],
    name: "lyrics",
    description: "Show the lyrics of the current song",
    preconditions: ["isPlayerPlaying"],
    requiredClientPermissions: ["EmbedLinks"]
})
export class LyricsCommand extends PlayerCommand {
    public override async playerRun(ctx: VentiContext, dispatcher: Dispatcher): Promise<any> {
        if (!(ctx instanceof VentiMessageContext)) await ctx.defer();
        const track = dispatcher.queue.currentTrack!;
        let lyrics: Lyrics | undefined;
        try {
            lyrics = await (dispatcher.player!.node.rest as VentiRest).getLyrics(track.base64);
        } catch (error) {
            this.container.logger.error(error);
            const isMissing = error instanceof RestError && error.status === 404;
            return ctx.send({
                embeds: [
                    Util.createEmbed(
                        "error",
                        isMissing ? "Lyrics aren't set up on my music server yet." : "I couldn't reach my songbook for the lyrics. Please try again later.",
                        true
                    )
                ]
            });
        }
        const lines = lyrics?.text?.split("\n") ?? lyrics?.lines.map(x => x.line) ?? [];
        if (!lyrics || lines.length === 0) {
            return ctx.send({
                embeds: [Util.createEmbed("error", `I don't know the words to ${track.displayLink}. Shall we just hum along?`, true)]
            });
        }

        const isMessage = ctx instanceof VentiMessageContext;
        const inRequester = ctx.transient;
        // Nobody can read the lyrics before a transient message is gone.
        if (isMessage) ctx.transient = false;
        const message = await ctx.send({
            embeds: [
                Util.createEmbed(
                    "info",
                    Util.fitLines(
                        lines.map(x => escapeMarkdown(x)),
                        3_800
                    )
                )
                    .setAuthor({ name: "📜 Lyrics" })
                    .setTitle(track.info.title.slice(0, 256) || "Unknown")
                    .setURL(track.info.uri ?? null)
                    .setThumbnail(track.displayThumbnail)
                    .setFooter({ text: `Lyrics from ${lyrics.provider}` })
            ]
        });
        if (isMessage && inRequester) expireMessage(message, LYRICS_LIFETIME);
        return message;
    }
}
