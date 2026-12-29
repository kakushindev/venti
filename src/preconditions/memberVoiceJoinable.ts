import type { CommandContext } from "@kakushin/command-context";
import { ContextPrecondition } from "@kakushin/command-context";
import { ApplyOptions } from "@sapphire/decorators";
import type { Precondition } from "@sapphire/framework";
import { ChannelType } from "discord.js";

@ApplyOptions<Precondition.Options>({
    name: "memberVoiceJoinable"
})
export class memberVoiceJoinable extends ContextPrecondition {
    public override contextRun(ctx: CommandContext): Precondition.Result {
        const voiceChannel = ctx.member?.voice.channel;
        if (ctx.guild?.members.me?.voice.channelId === voiceChannel?.id) return this.ok();
        if (!voiceChannel?.joinable) return this.error({ message: "I can't join your voice channel. Please check that I have permission to connect and that it isn't full." });
        if (voiceChannel.type === ChannelType.GuildVoice && !voiceChannel.speakable) {
            return this.error({ message: "I can't speak in your voice channel. A bard without a voice is no bard at all, so please let me speak!" });
        }
        return this.ok();
    }
}
