import type { Snowflake } from "discord.js";
import type { Venti } from "../structures/Venti.js";

type Guilds = Venti["prisma"]["orm"]["public"]["guilds"];
export type GuildData = NonNullable<Awaited<ReturnType<Guilds["first"]>>>;

export class GuildSetting {
    public constructor(public readonly client: Venti) {}

    public async fetchGuildRequester(id: Snowflake): Promise<{ channel: string | null | undefined; message: string | null | undefined }> {
        const data = await this.guilds.where({ id }).select("requester_channel", "requester_message").first();
        return { channel: data?.requester_channel, message: data?.requester_message };
    }

    public async setGuildRequester(id: Snowflake, channel: Snowflake, message: Snowflake): Promise<void> {
        await this.guilds.where({ id }).updateAndCount({ requester_channel: channel, requester_message: message });
    }

    public async clearGuildRequester(id: Snowflake): Promise<void> {
        await this.guilds.where({ id }).updateAndCount({ requester_channel: null, requester_message: null });
    }

    /** Reads the settings of a guild, and creates them with the defaults on first use. */
    public async get(id: Snowflake): Promise<GuildData> {
        return (await this.guilds.where({ id }).first()) ?? this.guilds.create({ id });
    }

    private get guilds(): Guilds {
        return this.client.prisma.orm.public.guilds;
    }
}
