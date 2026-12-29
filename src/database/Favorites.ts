import type { Snowflake } from "discord.js";
import type { Track as ShoukakuTrack } from "shoukaku";
import type { Venti } from "../structures/Venti.js";

const MAX_FAVORITES = 100;

export class Favorites {
    public constructor(public readonly client: Venti) {}

    /** Newest first. */
    public async list(userId: Snowflake): Promise<ShoukakuTrack[]> {
        const rows = await this.favorites
            .where({ user_id: userId })
            .orderBy(x => x.created_at.desc())
            .all();
        return rows.map(x => x.track as unknown as ShoukakuTrack);
    }

    /** Saves a song, or removes it when it was already saved. */
    public async toggle(userId: Snowflake, track: ShoukakuTrack): Promise<"added" | "full" | "removed"> {
        if (await this.remove(userId, track)) return "removed";
        const { total } = await this.favorites.where({ user_id: userId }).aggregate(x => ({ total: x.count() }));
        if (total >= MAX_FAVORITES) return "full";
        await this.favorites.create({
            user_id: userId,
            source: track.info.sourceName,
            identifier: track.info.identifier,
            track: { encoded: track.encoded, info: track.info, pluginInfo: {} }
        });
        return "added";
    }

    public async remove(userId: Snowflake, { info }: ShoukakuTrack): Promise<boolean> {
        return (await this.favorites.where({ user_id: userId, source: info.sourceName, identifier: info.identifier }).deleteAndCount()) > 0;
    }

    private get favorites(): Venti["prisma"]["orm"]["public"]["favorites"] {
        return this.client.prisma.orm.public.favorites;
    }
}
