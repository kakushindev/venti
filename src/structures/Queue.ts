import type { Track } from "./Track.js";

export enum LoopType {
    NONE = 0,
    ALL = 1,
    ONE = 2
}

export class Queue extends Array<Track> {
    public previousTrack!: Track;
    public get currentTrack(): Track | undefined {
        return this[0];
    }

    public get queueSize(): number {
        return Math.max(0, this.length - 1);
    }

    public get queued(): Track[] {
        return this.filter((x, i) => i !== 0);
    }

    /** Shuffles the upcoming tracks, the first one is playing and has to stay in place. */
    public shuffle(): void {
        for (let i = this.length - 1; i > 1; i--) {
            const j = 1 + Math.floor(Math.random() * i);
            [this[i], this[j]] = [this[j], this[i]];
        }
    }
}
