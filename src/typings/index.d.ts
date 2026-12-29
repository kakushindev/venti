import type { Guild, GuildMember, TextChannel, VoiceChannel } from "discord.js";

export interface DispatcherOptions {
    guild: Guild;
    member: GuildMember;
    textChannel: TextChannel;
    voiceChannel: VoiceChannel;
}
