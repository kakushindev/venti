import type { CommandContext } from "@kakushin/command-context";
import { ContextPrecondition } from "@kakushin/command-context";
import { ApplyOptions } from "@sapphire/decorators";
import type { Precondition } from "@sapphire/framework";

@ApplyOptions<Precondition.Options>({
    name: "memberInSameVoice"
})
export class memberInSameVoice extends ContextPrecondition {
    public override contextRun(ctx: CommandContext): Precondition.Result {
        const dispatcher = ctx.client.shoukaku.queue.get(ctx.guildId!);
        if (!dispatcher) return this.ok();
        const voiceChannel = ctx.member!.voice.channel;
        if (dispatcher.listeners.length === 0 && voiceChannel?.joinable) {
            dispatcher.destroy();
            return this.ok();
        }
        const current = ctx.guild!.members.me?.voice.channel;
        if (current && current.id !== voiceChannel?.id && dispatcher.listeners.length > 0 && !voiceChannel?.joinable) {
            return this.error({ message: `I'm already performing in ${current.toString()}. Come and join us there!` });
        }
        return this.ok();
    }
}
