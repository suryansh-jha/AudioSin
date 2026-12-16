// =====================================================
// Controlled contextual vocabulary (thesis Section 1.2)
// -----------------------------------------------------
// Four categories, chosen to answer different discovery
// questions:
//   SOUND_SOURCE     what produces the sound
//   FUNCTIONAL_ROLE  how it is used in an arrangement
//   GENRE_STYLE      broad musical setting
//   MOOD             perceived character (subjective)
//
// Uploaders choose from these values only (no free text),
// with at most MAX_TAGS_PER_CATEGORY values per category.
// To change the vocabulary, edit this file and restart the
// backend: new values are added to the database
// automatically. Removed values stay in the database but
// are no longer offered or accepted.
// =====================================================

export const MAX_TAGS_PER_CATEGORY = 3;

export const TAG_CATEGORIES = [
    { category: "SOUND_SOURCE", label: "Sound source" },
    { category: "FUNCTIONAL_ROLE", label: "Functional role" },
    { category: "GENRE_STYLE", label: "Genre / style" },
    { category: "MOOD", label: "Mood" }
];

export const VOCABULARY = {
    SOUND_SOURCE: [
        ["drums", "Drums"],
        ["percussion", "Percussion"],
        ["bass", "Bass"],
        ["guitar", "Guitar"],
        ["keys", "Piano / keys"],
        ["synth", "Synthesizer"],
        ["strings", "Strings"],
        ["winds", "Brass / woodwind"],
        ["vocals", "Vocals"],
        ["fx", "Sound effect / foley"]
    ],
    FUNCTIONAL_ROLE: [
        ["rhythm", "Rhythm / groove"],
        ["bassline", "Bassline"],
        ["melody", "Melody"],
        ["chords", "Chords / harmony"],
        ["lead", "Lead"],
        ["pad", "Pad"],
        ["texture", "Texture / ambience"],
        ["transition", "Transition / riser"],
        ["hit", "One-shot hit"],
        ["fill", "Fill / break"]
    ],
    GENRE_STYLE: [
        ["hip_hop", "Hip hop"],
        ["trap", "Trap"],
        ["house", "House"],
        ["techno", "Techno"],
        ["drum_and_bass", "Drum and bass"],
        ["pop", "Pop"],
        ["rock", "Rock"],
        ["ambient", "Ambient"],
        ["cinematic", "Cinematic"],
        ["lofi", "Lo-fi"]
    ],
    MOOD: [
        ["dark", "Dark"],
        ["bright", "Bright"],
        ["energetic", "Energetic"],
        ["calm", "Calm"],
        ["aggressive", "Aggressive"],
        ["melancholic", "Melancholic"],
        ["uplifting", "Uplifting"],
        ["tense", "Tense"],
        ["dreamy", "Dreamy"],
        ["warm", "Warm"]
    ]
};

// Flat list of { key, category, value, label }, e.g. key "MOOD:dark".
export const VOCABULARY_ENTRIES = TAG_CATEGORIES.flatMap(({ category }) =>
    VOCABULARY[category].map(([value, label]) => ({
        key: `${category}:${value}`,
        category,
        value,
        label
    }))
);

export const VOCABULARY_KEYS = new Set(VOCABULARY_ENTRIES.map((entry) => entry.key));
