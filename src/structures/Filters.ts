import type { FilterOptions } from "shoukaku";

interface FilterPreset {
    label: string;
    emoji: string;
    options: FilterOptions;
}

/** Lavalink keeps the filters it was given before, so every preset also resets the ones used by the others. */
const reset: FilterOptions = { equalizer: [], karaoke: null, timescale: null, rotation: null };

export const filterPresets = {
    none: { label: "No filter", emoji: "🍃", options: reset },
    bassboost: {
        label: "Bass boost",
        emoji: "🥁",
        options: { ...reset, equalizer: [0.2, 0.15, 0.1, 0.05].map((gain, band) => ({ band, gain })) }
    },
    nightcore: { label: "Nightcore", emoji: "🌙", options: { ...reset, timescale: { speed: 1.2, pitch: 1.2, rate: 1 } } },
    vaporwave: { label: "Vaporwave", emoji: "🌊", options: { ...reset, timescale: { speed: 0.85, pitch: 0.85, rate: 1 } } },
    "8d": { label: "8D audio", emoji: "🌀", options: { ...reset, rotation: { rotationHz: 0.2 } } },
    karaoke: { label: "Karaoke", emoji: "🎤", options: { ...reset, karaoke: { level: 1, monoLevel: 1, filterBand: 220, filterWidth: 100 } } }
} satisfies Record<string, FilterPreset>;

export type FilterName = keyof typeof filterPresets;

export function isFilterName(name: string): name is FilterName {
    return Object.hasOwn(filterPresets, name);
}
