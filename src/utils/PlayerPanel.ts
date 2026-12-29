import type { Guild } from "discord.js";
import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    MessageFlags,
    SeparatorBuilder,
    TextDisplayBuilder
} from "discord.js";
import { Images } from "../constants/index.js";
import type { Dispatcher } from "../structures/Dispatcher.js";
import { LoopType } from "../structures/Dispatcher.js";
import type { Track } from "../structures/Track.js";
import { Util } from "./Util.js";

const QUEUE_LIST_TRACKS = 10;
// All texts of a message share a limit of 4000 characters, this leaves plenty for the current song.
const QUEUE_LIST_LENGTH = 2_500;

export interface PlayerPanel {
    components: ContainerBuilder[];
    flags: MessageFlags.IsComponentsV2;
}

/** The player while a song is loaded. */
export function createPlayingPanel(dispatcher: Dispatcher): PlayerPanel {
    const { queue, player, loopState } = dispatcher;
    const track = queue[0];
    const paused = player?.paused ?? false;
    const container = new ContainerBuilder()
        .setAccentColor(Util.getColor(paused ? "warn" : "info"))
        .addTextDisplayComponents(
            text(`### ${paused ? "⏸ Paused" : "🎶 Now playing"}\n${track.displayLink}`),
            text(`🎤 ${Util.fieldValue(track.info.author)} • ⏱️ ${track.displayDuration} • 🙋 <@${track.requester}>`)
        )
        .addMediaGalleryComponents(image(track.displayThumbnail))
        .addTextDisplayComponents(text(createQueueList(queue.queued)))
        .addSeparatorComponents(new SeparatorBuilder())
        .addActionRowComponents(
            row(
                button("back", "⏮").setDisabled(!(queue.previousTrack as Track | undefined)),
                button("resumepause", paused ? "▶️" : "⏸", paused ? ButtonStyle.Success : ButtonStyle.Secondary),
                button("skip", "⏭"),
                button("stop", "⏹", ButtonStyle.Danger)
            ),
            createModeRow(loopState, queue.queueSize > 1)
        )
        .addTextDisplayComponents(text(`-# 📜 ${queue.queueSize} in queue • 🔊 ${player?.volume ?? 100}%`));
    return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

/** The player while nothing is playing. */
export function createIdlePanel(guild: Guild, prefix: string): PlayerPanel {
    const container = new ContainerBuilder()
        .setAccentColor(Util.getColor("info"))
        .addTextDisplayComponents(
            text(
                "### 🍃 What shall I play for you?\nThe stage is quiet... Join a voice channel, then send a song name or a link here. I already know every song in Teyvat, so don't hold back!"
            )
        )
        .addMediaGalleryComponents(image(Images.DEFAULT_BANNER))
        .addSeparatorComponents(new SeparatorBuilder())
        .addActionRowComponents(
            row(
                button("back", "⏮").setDisabled(true),
                button("resumepause", "▶️").setDisabled(true),
                button("skip", "⏭").setDisabled(true),
                button("stop", "⏹", ButtonStyle.Danger).setDisabled(true)
            )
        )
        .addTextDisplayComponents(text(`-# Prefix in ${Util.fieldValue(guild.name)}: \`${prefix}\``));
    return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

export function createQueueList(tracks: Track[]): string {
    if (tracks.length === 0) return "**🎼 Up next**\nNothing yet. Send a song name or a link here to add one!";
    const lines: string[] = [];
    let length = 0;
    for (const [i, track] of tracks.slice(0, QUEUE_LIST_TRACKS).entries()) {
        const line = `${i + 1}. ${track.displayTitle} \`${track.displayDuration}\` • <@${track.requester}>`;
        length += line.length + 1;
        if (length > QUEUE_LIST_LENGTH) break;
        lines.push(line);
    }
    const hidden = tracks.length - lines.length;
    if (hidden > 0) lines.push(`-# And **${hidden}** more...`);
    return `**🎼 Up next**\n${lines.join("\n")}`;
}

function createModeRow(loopState: LoopType, canShuffle: boolean): ActionRowBuilder<ButtonBuilder> {
    const [emoji, label] = {
        [LoopType.NONE]: ["🔁", "Loop: Off"],
        [LoopType.ALL]: ["🔁", "Loop: Queue"],
        [LoopType.ONE]: ["🔂", "Loop: Song"]
    }[loopState];
    return row(
        button("loop", emoji, loopState === LoopType.NONE ? ButtonStyle.Secondary : ButtonStyle.Primary).setLabel(label),
        button("shuffle", "🔀").setLabel("Shuffle").setDisabled(!canShuffle)
    );
}

/** The ID after the prefix is the name of the command to run, see the interactionCreate listener. */
function button(id: string, emoji: string, style = ButtonStyle.Secondary): ButtonBuilder {
    return new ButtonBuilder().setCustomId(`player_${id}`).setEmoji({ name: emoji }).setStyle(style);
}

function row(...buttons: ButtonBuilder[]): ActionRowBuilder<ButtonBuilder> {
    return new ActionRowBuilder<ButtonBuilder>().addComponents(buttons);
}

function text(content: string): TextDisplayBuilder {
    return new TextDisplayBuilder().setContent(content);
}

function image(url: string): MediaGalleryBuilder {
    return new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL(url));
}
