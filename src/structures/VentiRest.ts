import { Rest } from "shoukaku";

/** @see https://github.com/topi314/LavaLyrics#lyrics-object */
export interface Lyrics {
    sourceName: string;
    provider: string;
    text: string | null;
    lines: { timestamp: number; line: string }[];
}

export class VentiRest extends Rest {
    /** Needs the LavaLyrics plugin, without it the server responds with 404. Resolves to undefined when there are no lyrics. */
    public async getLyrics(track: string): Promise<Lyrics | undefined> {
        return this.fetch<Lyrics>({ endpoint: "/lyrics", options: { params: { track, skipTrackSource: "false" } } });
    }
}
