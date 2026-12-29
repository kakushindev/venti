import type { Guild } from "discord.js";
import {
    ActionRowBuilder,
    ButtonBuilder,
    ButtonStyle,
    ContainerBuilder,
    MediaGalleryBuilder,
    MediaGalleryItemBuilder,
    LabelBuilder,
    MessageFlags,
    ModalBuilder,
    SeparatorBuilder,
    StringSelectMenuBuilder,
    TextDisplayBuilder,
    TextInputBuilder,
    TextInputStyle
} from "discord.js";
import { hasMessageContent } from "../config.js";
import { Images } from "../constants/index.js";
import type { Dispatcher } from "../structures/Dispatcher.js";
import { LoopType } from "../structures/Dispatcher.js";
import { filterPresets } from "../structures/Filters.js";
import { searchSources } from "../structures/ShoukakuHandler.js";
import type { Track } from "../structures/Track.js";
import { Util } from "./Util.js";

const QUEUE_LIST_TRACKS = 10;
const MENU_OPTIONS = 25;
/** How to request a song in the requester channel, continues a sentence. */
export const requestHint = hasMessageContent ? "send a song name or a link here" : "press **➕ Add song** or use `/play`";
// All texts of a message share a limit of 4000 characters, this leaves plenty for the current song.
const QUEUE_LIST_LENGTH = 2_500;

export interface PlayerPanel {
    components: ContainerBuilder[];
    flags: MessageFlags.IsComponentsV2;
}

/** The player while a song is loaded. */
export function createPlayingPanel(dispatcher: Dispatcher): PlayerPanel {
    const { queue, player } = dispatcher;
    const track = queue[0];
    const paused = player?.paused ?? false;
    const volume = player?.volume ?? 100;
    const container = new ContainerBuilder()
        .setAccentColor(Util.getColor(paused ? "warn" : "info"))
        .addTextDisplayComponents(
            text(`### ${paused ? "⏸ Paused" : "🎶 Now playing"}\n${track.displayLink}`),
            text(`🎤 ${Util.fieldValue(track.info.author)} • ⏱️ ${track.displayDuration} • 🎧 ${track.displaySource} • 🙋 <@${track.requester}>`)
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
            createModeRow(dispatcher),
            row(
                button("volumedown", "🔉").setDisabled(volume <= 1),
                button("volumeup", "🔊").setDisabled(volume >= 100),
                button("favorite", "❤️"),
                button("lyrics", "📜").setLabel("Lyrics"),
                button("add", "➕", ButtonStyle.Success).setLabel("Add song")
            )
        )
        .addActionRowComponents(...createMenus(dispatcher))
        .addTextDisplayComponents(text(`-# 📜 ${queue.queueSize} in queue • 🔊 ${volume}%`));
    return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

/** The player while nothing is playing. */
export function createIdlePanel(guild: Guild, prefix: string): PlayerPanel {
    const container = new ContainerBuilder()
        .setAccentColor(Util.getColor("info"))
        .addTextDisplayComponents(
            text(`### 🍃 What shall I play for you?\nThe stage is quiet... Join a voice channel, then ${requestHint}. I already know every song in Teyvat, so don't hold back!`)
        )
        .addMediaGalleryComponents(image(Images.DEFAULT_BANNER))
        .addSeparatorComponents(new SeparatorBuilder())
        .addActionRowComponents(
            row(
                button("back", "⏮").setDisabled(true),
                button("resumepause", "▶️").setDisabled(true),
                button("skip", "⏭").setDisabled(true),
                button("stop", "⏹", ButtonStyle.Danger).setDisabled(true)
            ),
            row(button("add", "➕", ButtonStyle.Success).setLabel("Add song"), button("playfavorites", "❤️").setLabel("Play my favorites"))
        )
        .addTextDisplayComponents(text(`-# Prefix in ${Util.fieldValue(guild.name)}: \`${prefix}\``));
    return { components: [container], flags: MessageFlags.IsComponentsV2 };
}

export function createQueueList(tracks: Track[]): string {
    if (tracks.length === 0) return `**🎼 Up next**\nNothing yet. To add a song, ${requestHint}!`;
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

function createModeRow({ loopState, autoplay, queue }: Dispatcher): ActionRowBuilder<ButtonBuilder> {
    const [emoji, label] = {
        [LoopType.NONE]: ["🔁", "Loop: Off"],
        [LoopType.ALL]: ["🔁", "Loop: Queue"],
        [LoopType.ONE]: ["🔂", "Loop: Song"]
    }[loopState];
    return row(
        button("loop", emoji, loopState === LoopType.NONE ? ButtonStyle.Secondary : ButtonStyle.Primary).setLabel(label),
        button("shuffle", "🔀")
            .setLabel("Shuffle")
            .setDisabled(queue.queueSize < 2),
        button("autoplay", "♾️", autoplay ? ButtonStyle.Primary : ButtonStyle.Secondary).setLabel(`Autoplay: ${autoplay ? "On" : "Off"}`)
    );
}

function createMenus({ queue, filter }: Dispatcher): ActionRowBuilder<StringSelectMenuBuilder>[] {
    const filters = new StringSelectMenuBuilder()
        .setCustomId("player_filter")
        .addOptions(Object.entries(filterPresets).map(([value, { label, emoji }]) => ({ value, label, emoji: { name: emoji }, default: value === filter })));
    const menus = [filters];
    if (queue.queueSize > 0) {
        const upcoming = queue.queued.slice(0, MENU_OPTIONS).map((x, i) => ({
            value: x.id,
            label: `${i + 1}. ${x.info.title}`.slice(0, 100),
            description: `${x.info.author.slice(0, 80)} • ${x.displayDuration}`
        }));
        menus.unshift(new StringSelectMenuBuilder().setCustomId("player_queue").setPlaceholder("🎼 Play now or remove a song...").addOptions(upcoming));
    }
    return menus.map(x => new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(x));
}

/** The form behind the button to add a song. */
export function createRequestModal(): ModalBuilder {
    return new ModalBuilder()
        .setCustomId("player_add")
        .setTitle("🎵 What shall I play?")
        .addLabelComponents(
            new LabelBuilder()
                .setLabel("Song name or link")
                .setDescription("Links from YouTube, Spotify and Apple Music work, playlists too")
                .setTextInputComponent(new TextInputBuilder().setCustomId("query").setStyle(TextInputStyle.Short).setMaxLength(500)),
            new LabelBuilder()
                .setLabel("Where to search for a song name")
                .setStringSelectMenuComponent(
                    new StringSelectMenuBuilder()
                        .setCustomId("source")
                        .addOptions(Object.entries(searchSources).map(([value, { name }]) => ({ value, label: name, default: value === "youtube" })))
                )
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
