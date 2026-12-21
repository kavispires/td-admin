// ==========================================
// TDR TYPES
// Version: 2.3.13
// ==========================================

// ==========================================
// SHARED PRIMITIVES
// ==========================================

export type UID = string;
export type Language = 'en' | 'pt';
export type DualLanguageValue<T = string> = { en: T; pt: T };
export type DateMilliseconds = number;

// ==========================================
// SPECIAL CASES
// ==========================================

/**
 * Word List used in words-N-letters**.json files
 */
export type WordList = string[];

/**
 * Image Credo Data used in image-credo.json file
 */
export type ImageCredoData = Record<string, UID[]>;

/**
 * Image Decks Data used in image-decks.json file
 */
export type ImageDecksData = Record<string, number>;

// ==========================================
// TDR CARD STYLE TYPES
// ==========================================

/**
 * Generic text card
 * Used for: categories, challenges, characters, galeria-de-sonhos, labirinto-secreto,
 * linhas-cruzadas, scenarios, single-words, spy-questions, things-qualities, emotions, colors, descriptors,
 * tree-words, warning-signs-descriptors, warning-signs-subjects, riddle-words, ridder-conjunctions
 */
export type TextCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The text of the card
   */
  text: string;
  /**
   * Flag indicating if it's nsfw
   */
  nsfw?: boolean;
  /**
   * Flag indicating if it's exclusive to a group
   */
  private?: boolean;
};

export interface AdjectiveData {
  /**
   * Unique identifier for the card
   */
  id: string;
  /**
   * The adjective text
   */
  text: string;
  /**
   * Flag indicating if it's nsfw
   */
  nsfw?: boolean;
  /**
   * The list of tags associated with the adjective. Examples:
   * 'condition' | 'emotion' | 'personality' | 'sensory' | 'shape' | 'size' | 'slang' | 'taste' | 'temperature' | 'texture' | 'vibe'
   **/
  tags?: string[];
}

/**
 * Arte Ruim Card
 * Used for: arte-ruim-cards
 */
export type ArteRuimCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * the text of the card
   */
  text: string;
  /**
   * The level of difficulty of the card (0-5)
   */
  level: number;
};

/**
 * Arte Ruim Card
 * Used for: arte-ruim-groups
 */
export type ArteRuimGroupData = {
  /**
   * Unique identifier for the card
   */
  id: string;
  /**
   * The name of the group
   */
  theme: string;
  /**
   * The cards in the group
   */
  cards: Record<ArteRuimCardData['id'], ArteRuimCardData['text']>;
};

/**
 * Arte Ruim Pair
 * Used for: arte-ruim-pairs
 */
export type ArteRuimPairData = {
  /**
   * Unique identifier for the card
   */
  id: string;
  /**
   * The two cards (text) in the pair
   */
  values: [string, string];
};

/**
 * Boss Idea card
 * Used for: warehouse-boss-ideas
 */
export type BossIdeaCardData = {
  id: string;
  /**
   * The title of the boss idea.
   */
  title: DualLanguageValue;
  /**
   * The type of the boss idea, used for filtering and sorting (eg: communication, movement, etc). Can be a custom string depending on the game.
   */
  type: string;
  /**
   * The boss idea speech bubble.
   */
  subtitle: DualLanguageValue;
  /**
   * The instructions of the idea
   */
  description: DualLanguageValue;
  /**
   * The instructions after the placement is confirmed
   */
  afterPlacement: DualLanguageValue;
  /**
   * The level of difficulty
   */
  difficulty: number;
  /**
   * The original rule
   */
  ogRule?: string;
  /**
   * If the idea is implemented in the game
   */
  disabled?: boolean;
};

/**
 * Character Archetype
 * Used for: character-archetypes
 */
export type CharacterArchetypeData = {
  /**
   * Unique identifier for the archetype
   */
  id: UID;
  /**
   * The name of the archetype
   */
  name: string;
  /**
   * The group the archetype belongs to
   */
  group: 'authority' | 'courage' | 'creativity' | 'darkness' | 'innocence' | 'love' | 'passion' | 'wisdom';
  /**
   * The positive aspect and description of the archetype
   */
  positive: {
    aspect: string;
    description: string;
  };
  /**
   * The negative aspect and description of the archetype
   */
  negative: {
    aspect: string;
    description: string;
  };
  /**
   * Flag indicating if the archetype is official
   */
  official: boolean;
};

/**
 * Choice Card
 * Used for: choices
 */
export type ChoiceCardData = {
  /**
   * Unique identifier for the card
   */
  id: string;
  /**
   * The type of the card
   */
  type: 'best-of-three' | 'this-that';
  /**
   * The list of options
   */
  options: string[];
  /**
   * The question (only present when type is best-of-three)
   */
  question?: string;
};

/**
 * City Location Card
 * Used for: planejamento-urbano
 */
export type CityLocationData = {
  /**
   * Unique identifier for the card
   */
  id: string;
  /**
   * The name of the location
   */
  name: DualLanguageValue;
  /**
   * The category of the location
   */
  category: string;
  /**
   * Flag indicating if it's NSFW
   */
  nsfw?: boolean;
};

/**
 * Concept Card
 * Used for: concepts
 */
export type ConceptData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The name of the concept
   */
  name: string;
  /**
   * Other names for the concept
   */
  additionalNames: string[];
  /**
   * Query terms using when searching for the concept
   */
  queryTerms: string;
  /**
   * Flag indicating if the concept is default (original to the game)
   */
  default: boolean;
  /**
   * The type of concept
   */
  type: string;
};

/**
 * Contender Card
 * Used for: contenders
 */
export type ContenderCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The name of the contender
   */
  name: DualLanguageValue;
  /**
   * If the contender is exclusive to a language
   */
  exclusivity?: Language;
  /**
   * The characters description
   */
  description?: DualLanguageValue;
  /**
   * The groups the contender belongs to
   */
  decks?: string[];
  /**
   * Flag indicating if it's NSFW
   */
  nsfw?: boolean;
};

/**
 * Crime Hediondo Card
 * Used for: crime-evidence, crime-weapons, crime-victims, crime-locations
 */
export type CrimesHediondosCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The type of the card
   */
  type: 'weapon' | 'evidence' | 'location' | 'victim' | (string & NonNullable<unknown>);
  /**
   * The name of the card
   */
  name: DualLanguageValue;
  /**
   * Item Id for the illustration icon
   */
  itemId?: string;
  /**
   * The likelihood of the answers for a given scene
   */
  likelihood?: Record<string, number[]>;
};

/**
 * Crime Scene Tile
 * Used for: crime-scenes
 */
export type CrimeSceneTileData = {
  /**
   * Unique identifier for the card
   */
  id: string;
  /**
   * The title of the crime scene tile
   */
  title: DualLanguageValue;
  /**
   * The description of the crime scene tile
   */
  description: DualLanguageValue;
  /**
   * Array of values of the crime scene tile (always 6)
   */
  values: DualLanguageValue[];
  /**
   * The type (cause, evidence, location, scene)
   */
  type: string;
  /**
   * Flag indicating if the tile is for a specific type of card
   */
  specific?: string | null;
  /**
   * Indicates the order card types should be analyzed
   */
  likelihoodPriority?: string[];
};

/**
 * Crime Reason Card
 * Used for: crime-reasons
 */
export type CrimeReasonData = {
  /**
   * Unique identifier for the card
   */
  id: string;
  /**
   * The title of the crime reason tile
   */
  title: DualLanguageValue;
  /**
   * The feature associated with the crime reason (usually 'general')
   */
  feature: string;
};

/**
 * Dating Candidate Card
 * Used for: dating-candidate
 */
export type DatingCandidateCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The text of the card
   */
  text: string;
  /**
   * The type of the card
   */
  type: 'fun-fact' | 'interest' | 'need';
};

/**
 * Dating Candidate Image Card
 * Used for: dating-candidate-heads, dating-candidate-bodies
 */
export type DatingCandidateImageCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The name of the image
   */
  name: DualLanguageValue;
  /**
   * The type of the card
   */
  type: 'head' | 'body';
};

export type DiagramTopicData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The text of the card
   */
  text: string;
  /**
   * The type of the card
   */
  type: 'attribute' | 'word' | 'context';
  /**
   * The level of the card
   */
  level: number;
  /**
   * If the topic comes from its original source
   */
  og?: boolean;
};

export type DilemmaCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The prompt of the card (usually a prefix)
   */
  prompt: string;
  /**
   * The left option
   */
  left: string;
  /**
   * The right option
   */
  right: string;
  /**
   * Flag indicating if it's nsfw
   */
  nsfw?: boolean;
};

/**
 * Group Question Card
 * Used to build a question with a prefix, number and suffix
 * eg: Name 3 fruits
 * Used for: group-questions
 */
export type GroupQuestionCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The prefix in the question
   */
  prefix: string;
  /**
   * The number in the question
   */
  number: number;
  /**
   * The suffix in the question
   */
  suffix: string;
};

/**
 * Image Cards Descriptor
 */
export type ImageCardDescriptorData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * A title for the image
   */
  title: DualLanguageValue;
  /**
   * A detailed description of the image (up to 50 words)
   */
  description: DualLanguageValue;
  /**
   * List of keywords/tags related to the image per language stringified with commas
   * (e.g. "cat,animal,pet" or "gato,animal,estimação")
   */
  keywords: DualLanguageValue;
  /**
   * Flag indicating an outstanding card
   */
  favorite?: boolean;
  /**
   * List of triggers present in the image (credo)
   */
  triggers?: string[];
  /**
   * Card ids from the theme-words deck associated with the image
   */
  associatedDreams?: UID[];
  /**
   * The date in milliseconds the card was last updated
   */
  updatedAt: DateMilliseconds;
};

/**
 * Monster Image Orientation data
 * Used for: monster-orientation
 */
export type MonsterImageData = {
  /**
   * Unique identifier for the card
   */
  id: string;
  /**
   * The orientation of the card
   */
  orientation: string;
};

/**
 * Movie Card
 * Used for: movies
 */
export type MovieCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The prefix of the title of the movie
   */
  prefix: string;
  /**
   * The suffix of the title of the movie
   */
  suffix: string;
};

/**
 * Movie Review Card
 * Used for: movie-reviews
 */
export type MovieReviewCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * the text of the card
   */
  text: string;
  /**
   * The type of review
   */
  type: 'good' | 'bad';
  /**
   * The parts of the text that should be highlighted
   */
  highlights?: string[];
};

/**
 * Naming Prompt Card
 * Card with a prompt to name something specific
 * eg: Name an animal
 * Used for: naming-prompts
 */
export type NamingPromptCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * the text of the card
   */
  text: string;
  /**
   * The set the card comes from
   */
  set: string;
  /**
   * The level of difficulty of the card
   */
  level: number;
};

export type ObjectFeatureCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The text of the feature
   */
  title: DualLanguageValue;
  /**
   * The description of the feature
   */
  description: DualLanguageValue;
  /**
   * The level of difficulty
   */
  level: number;
};

/**
 * Quantitative Question Card
 * Used for: quantitative-questions
 */
export type QuantitativeQuestionCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The question of the card
   */
  question: string;
  /**
   * Flag indicating if the question refers to a range from 0 to 100
   */
  scale?: boolean;
};

/**
 * Spectrum Card
 * eg: Hot - Cold
 * Used for: spectrums
 */
export type SpectrumCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The left side of the spectrum (usually negative)
   */
  left: string;
  /**
   * The right side of the spectrum (usually positive)
   */
  right: string;
};

/**
 * Spy Location Card
 * Use for: spy-locations
 */
export type SpyLocationData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The name of the location
   */
  name: string;
  /**
   * The list of roles belonging to the location
   */
  roles: string[];
};

/**
 * Teenage Student Card
 * Used for: teenage-students
 */
export type TeenageStudentData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The title of the teenager
   */
  title: DualLanguageValue;
  /**
   * The name of the teenager
   */
  name: DualLanguageValue;
  /**
   * The social group the student belongs to
   */
  socialGroupId: string;
  /**
   * The gender of the teenager (male, female, both)
   **/
  gender: string;
  /**
   * the teenager ethnicity (white, black, asian, mixed, latino, etc...)
   */
  ethnicity: string;
  /**
   * The teenager's age range ("freshman", "sophomore", "junior", "senior")
   */
  age: string;
  /**
   * The teenager's build ("small", "medium", "large")
   */
  build: string;
  /**
   * The teenager's height ("short", "medium", "tall")
   */
  height: string;
  /**
   * us-gb id for the student
   */
  imageId: UID;
};

/**
 * Teenage Rumor Card
 * Used for: teenage-rumors
 */
export type TeenageRumorData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The text of the rumor
   */
  text: DualLanguageValue;
  /**
   * If the rumour is exclusive to a student type
   */
  exclusive: string;
};

/**
 * Teenage Motivation Card
 * Used for: teenage-motivations
 */
export type TeenageMotivationData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The title of the motivation
   */
  title: DualLanguageValue;
  /**
   * The description of the motivation
   */
  description: DualLanguageValue;
  /**
   * Indication if the motivation is a beginner one
   */
  beginner?: boolean;
};

/**
 * Thing Prompt Card to usually name something
 * Used for: things-qualities
 */
export type ThingPromptCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The text of the card
   */
  text: string;
  /**
   * Optional description to clarify the text
   */
  description?: string;
};

/**
 * Topic Card
 * Used for: topics
 */
export type TopicCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The topic label
   */
  label: string;
  /**
   * The topic category
   */
  category: string;
  /**
   * The level of difficulty
   */
  level: number;
  /**
   * Flag indicating if it's nsfw
   */
  nsfw?: boolean;
};

/**
 * Tweet Card
 * Used for: tweets
 */
export type TweetCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * the text of the card
   */
  text: string;
};

// ==========================================
// ITEMS AND ATTRIBUTES TYPES
// ==========================================

/**
 * Item Card
 * Used for: items
 */
export type ItemData = {
  /**
   * Unique identifier for the item
   */
  id: UID;
  /**
   * The name of the item
   */
  name: DualLanguageValue;
  /**
   * The groups the item can be used in
   */
  decks?: string[];
  /**
   * Flag indicating if it's nsfw
   */
  nsfw?: boolean;
  /**
   * Other names for the item in English
   */
  aliasesEn?: string[];
  /**
   * Other names for the item in Portuguese
   */
  aliasesPt?: string[];
};

/**
 * Item Atributes Values
 */
export type ItemAttributesValuesData = {
  /**
   * Unique identifier for the item
   */
  id: UID;
  /**
   * The dictionary of ItemAttribute id and their values
   */
  attributes: Record<string, -10 | -3 | -1 | 5 | 10 | (number & NonNullable<unknown>)>;
  /**
   * Indicates if all attributes have been assigned numbers
   */
  complete?: boolean;
  /**
   * The timestamp of the last update
   */
  updatedAt?: number;
  /**
   * The alien message using prefixes and attribute keys (only available if the item is complete)
   * (^) -10, (!) -3, (~) -1, (+) 5, (*) 10
   */
  signature?: string;
  /**
   * The percentage of non-unclear attribute values
   */
  reliability?: number;
  /***
   * The value of the absolute extreme opposite and all positive values in attributes
   */
  score?: number;
};

/**
 * Item Attribute
 */
export type ItemAttributeData = {
  /**
   * Unique identifier for the attribute (first 3 letters)
   */
  id: string;
  /**
   * The name of the attribute
   */
  name: DualLanguageValue;
  /**
   * The description of the attribute
   */
  description: DualLanguageValue;
  /**
   * The level of difficulty
   */
  level: number;
  /**
   * Priority value when sorting ties (opposite attributes share the same priority)
   */
  priority: number;
  /**
   * The sprite id of the attribute
   */
  spriteId: string;
  /**
   * Present on the original game
   */
  default?: boolean;
  /**
   * Used for attributes that only accept yes/no (unclear) values (-3, -1, 5)
   */
  limited?: boolean;
  /**
   * Used for attributes who are a subset of others or very specific
   */
  specific?: boolean;
  /**
   * Flag indicating another attribute that is directly the opposite of this one
   */
  oppositeId?: string;
  /**
   * Flag indicating another attribute that is a super set of this one and confusing in the same context
   */
  relatedId?: string;
  /**
   * Keywords string to help with search
   */
  keywords: string;
};

/**
 * Item Group
 * Large collections of items based on a general group name (e.g. Mammals)
 */
export type ItemGroupData = {
  /**
   * Unique identifier for the group
   */
  id: UID;
  /**
   * The name of the group
   */
  name: DualLanguageValue;
  /**
   * The items in the group
   */
  itemsIds: UID[];
  /**
   * Keywords to search for the group
   */
  keywords: string;
  /**
   * Flag indicating if it's nsfw (usually if more than 30% of its items are nsfw)
   */
  nsfw?: boolean;
};

/**
 * Theme Item Group
 * More specific collections of items based on a theme (e.g. Mammals in the Jungle)
 */
export interface ThemeItemGroupData {
  /**
   * Unique identifier for the group
   */
  id: UID;
  /**
   * The name of the group
   */
  name: DualLanguageValue;
  /**
   * The category of the group (being, place, object, or rarely a custom string)
   */
  category: 'being' | 'place' | 'object' | (string & NonNullable<unknown>);
  /**
   * The list of items names (and ids, if the itemId does not exist in the library, it's suffixed with `_TODO`)
   */
  items: {
    itemId: UID;
    name: DualLanguageValue;
  }[];
}

// ==========================================
// DAILY SETS
// ==========================================

export type DailyDiscSet = {
  /**
   * The id (the setId in the library OR the date in a daily game)
   */
  id: string;
  /**
   * The title of the set
   */
  title: DualLanguageValue;
  /**
   * The items in the set
   */
  itemsIds: UID[];
};

export type DailyLocationSet = {
  /**
   * The id (the setId in the library OR the date in a daily game)
   */
  id: UID;
  /**
   * The name of the location
   */
  location: string;
  /**
   * An array of 5 clues related to the location, ordered from the most obscure to the most obvious
   */
  clues: string[];
};

export type DailyMovieSet = {
  /**
   * The id (the setId in the library OR the date in a daily game)
   */
  id: UID;
  /**
   * The title of the set
   */
  title: string;
  /**
   * The items in the set
   */
  itemsIds: UID[];
  /**
   * The release year of the movie
   */
  year: number;
};

/**
 * Image Card Passcode Set
 * @deprecated
 */
export type ImageCardPasscodeSet = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * List of passcode for the cards, it should be order from easier to harder
   */
  passcode: string[];
  /**
   * Cards related to the passcode. Minimum of 3 cards
   */
  imageCardsIds: UID[];
};

/**
 * Daily Passcode Set
 */
export type DailyPasscodeSet = {
  /**
   * Unique identifier for the set
   */
  id: UID;
  /**
   * Main passcode words extracted from ImageCardDescriptorData.keywords
   */
  passcodes: string[];
  /**
   * List of synonyms for the passcodes
   */
  synonyms: string[];
};

export type DailyQuartetSet = {
  /**
   * The id (the setId in the library OR the date in a daily game)
   */
  id: UID;
  /**
   * The title of the set
   */
  title: string;
  /**
   * The items in the set
   */
  itemsIds: UID[];
  /**
   * The level of difficulty of the set
   */
  level: number;
  /**
   * The type of quartet (visual, word, general, meaning)
   */
  type?: string;
  /**
   * Indicating that something must be done with the set
   */
  flagged?: boolean;
};

export type DailyDiagramRuleData = {
  /**
   * The id (the setId in the library OR the date in a daily game)
   */
  id: UID;
  /**
   * The title of the set
   */
  title: string;
  /**
   * The level of difficulty of the set
   */
  level: number;
  /**
   * The type of rules
   */
  type: string;
  /**
   * Indicates  how a rule is verified
   */
  method: 'auto' | 'manual' | 'dependency';
  /**
   * The date in milliseconds the rule was last updated
   */
  updatedAt: DateMilliseconds;
};

export type DailyDiagramItemData = {
  /**
   * The item id
   */
  itemId: UID;
  /**
   * The set name of the item
   * (if changed, the rules must be re-checked)
   */
  name: string;
  /**
   * Word separated in syllables with : as a separator
   * e.g. "alien" -> "a:li:en"
   */
  syllables?: string;
  /**
   * The stressed syllable in the word
   * 0 is the last syllable, 1 is the second to last, etc.
   */
  stressedSyllable?: number;
  /**
   * The list of rules the item agrees with by number (actual rule id is ddr-<number>-pt)
   */
  rules: number[];
  /**
   * The date in milliseconds the rule was last updated
   */
  updatedAt: DateMilliseconds;
};

/**
 * Represents the historical events for a specific year.
 */
export interface DailyHistoryYearEventsData {
  /**
   * The year for which the historical events are listed.
   */
  year: number;
  /**
   * The list of historical events for the year with their respective categories and descriptions.
   */
  events: {
    /**
     * A short headline (1-5 words) summarizing the historical event.
     */
    headline: string;
    /**
     * The text describing the historical event.
     */
    text: string;
    /**
     * The category of the historical event.
     */
    category: 'brasil' | 'curiosidade' | 'esportes' | 'mundo' | 'pop' | 'tecnologia';
  }[];
}

/**
 * Represents a quote from a song lyric, including details about the song and its content.
 */
export type SongLyricQuoteData = {
  /**
   * The unique identifier for the song lyric quote.
   */
  id: string;
  /**
   * The artist of the song.
   */
  artist: string;
  /**
   * The title of the song.
   */
  title: string;
  /**
   * The lyric of the song.
   */
  lyric: string;
  /**
   * If the song is not in Brazilian portuguese, indicate the language of the song.
   */
  internationalization?: 'en' | 'es' | string;
  /**
   * Indicates whether the song lyric quote contains content that is not safe for work (NSFW).
   */
  nsfw?: boolean;
};

// ==========================================
// AGGREGATED DATA TYPES
// ==========================================

/**
 * Represents an entry of a drawing.
 */
export type DrawingEntryData = {
  /**
   * The unique identifier of the drawing entry (format: "<cardId>;;<artistId>;;<timestamp>").
   */
  id: UID;
  /**
   * The drawing content (a stringified JSON array of points).
   */
  drawing: string;
  /**
   * The timestamp when the drawing was created, in milliseconds.
   */
  createdAt: DateMilliseconds;
  /**
   * The unique identifier of the artist who created the drawing.
   */
  artistId: string;
};

/**
 * TDR Drawing Data
 */
export type DrawingData = {
  /**
   * The unique identifier of the card. (same as ArteRuimCard.id).
   */
  id: UID;
  /**
   * The text of the card. (same as ArteRuimCard.text).
   */
  text: string;
  /**
   * The list of drawing entries for the card.
   */
  drawings: DrawingEntryData[];
  /**
   * The timestamp when the drawing was last updated, in milliseconds.
   */
  updatedAt: DateMilliseconds;
};

// ==========================================
// MOVIE GENRE DATA TYPES
// ==========================================

type MovieGenderData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The name of the genre
   */
  name: DualLanguageValue;
  /**
   * The additive rating level (to determine the audience rating)
   */
  rating: number;
  /**
   * Lists of roles this genre requires
   */
  rolesIds: UID[];
  /**
   * The description of the genre
   */
  description: DualLanguageValue;
};

type MovieSubGenreData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The name of the subgenre
   */
  name: DualLanguageValue;
  /**
   * The additive rating level (to determine the audience rating)
   */
  rating: number;
  /**
   * Lists of roles this sub-genre might have
   */
  rolesIds: UID[];
  /**
   * The description of the subgenre
   */
  description: DualLanguageValue;
};

type MovieRoleData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The name of the role
   */
  title: DualLanguageValue;
  /**
   * The description of the role
   */
  description: DualLanguageValue;
  /**
   * The level of complexity of the role (how many starting traits it requires 1-3)
   */
  complexity: number;
  /**
   * The number of actors that would audition to this role
   */
  pool: number;
  /**
   * The type of role (main, supporting, extra) for iconography purposes
   */
  type: string;
};

type MovieFeatureData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The name of the feature
   */
  name: DualLanguageValue;
  /**
   * The probability of the feature appearing in the movie (percentage 0-100)
   */
  probability: number;
  /**
   * The additive rating level (to determine the audience rating) (may be negative)
   */
  rating: number;
};

/**
 * Movie Genres Data
 * Used in movie-genres
 */
export type MovieGenres = {
  genres: Record<string, MovieGenderData>;
  subGenres: Record<string, MovieSubGenreData>;
  roles: Record<string, MovieRoleData>;
  features: Record<string, MovieFeatureData>;
};

// ==========================================
// SUSPECTS AND TESTIMONY DATA TYPES
// ==========================================

/**
 * Suspect Style Variant
 */
export type SuspectStyleVariant = 'gb' | 'rl' | 'px' | 'fx' | (string & NonNullable<unknown>);

/**
 * Enforces a format like "85|-2|0.8" or "85|-2"
 * (y-position percentage|angle in degrees|scale)
 */
type SuspectPackedTransformString = `${number}|${number}|${number}` | `${number}|${number}`;

/**
 * Suspect Card
 * Used for: suspects
 */
export type SuspectCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The name of the suspect
   */
  name: DualLanguageValue;
  /**
   * Descriptive label of the suspect representing their persona
   */
  persona: DualLanguageValue;
  /**
   * The deck the suspect belongs to
   */
  deck: 'adult' | 'kid' | 'pet' | 'teen' | 'other' | (string & NonNullable<unknown>);
  /**
   * The gender of the suspect
   */
  gender:
    | 'male'
    | 'female'
    | 'transgender'
    | 'none'
    | 'non-binary'
    | 'fluid'
    | (string & NonNullable<unknown>);
  /**
   * The race of the suspect
   */
  race:
    | 'white' // broadly European / light-skinned
    | 'black' // broadly African / Afro-descendant
    | 'asian' // East / Southeast / South Asian appearance
    | 'brown' // many MENA / Latino / South Asian / mixed appearances
    | 'indigenous' // Native / First Nations / Aboriginal, etc.
    | 'mixed' // clearly mixed / ambiguous features
    | 'other'
    | (string & NonNullable<unknown>);
  /**
   * The age range of the suspect
   */
  age:
    | '0'
    | '0-10'
    | '18-21'
    | '21-30'
    | '30-40'
    | '40-50'
    | '50-60'
    | '60-70'
    | '70-80'
    | '80-90'
    | (string & NonNullable<unknown>);
  /**
   * The build of the suspect
   */
  build: 'thin' | 'average' | 'large' | 'muscular' | (string & NonNullable<unknown>);
  /**
   * The height of the suspect
   */
  height: 'short' | 'medium' | 'tall' | (string & NonNullable<unknown>);
  /**
   * List of features in the suspect image (gb style as reference point)
   */
  features: string[];
  /**
   * Packed coordinates for dynamic name placement on the Polaroid.
   * Format: <y>|<angle>|<size> (separated by a pipe).
   * @example "85|-2|0.8"
   */
  labelTransform?: SuspectPackedTransformString;
  /**
   * Flag indicating if the suspect is exclusive to the gb style
   */
  gbExclusive?: true | boolean;
};

/**
 * Extended Suspect Info Card
 * Used for: suspects-extended-info
 * Provides additional information about a suspect
 */
export type SuspectExtendedInfoData = {
  /**
   * Unique identifier for the card that matches its SuspectCard equivalent
   */
  id: UID;
  /**
   * AI prompt descriptor
   */
  prompt: string;
  /**
   * AI description of the gb style variant
   */
  description: string;
  /**
   * Animal for zootopia style
   */
  animal: string;
  /**
   * Occupation of the suspect
   */
  occupation: string;
  /**
   * MBTI personality type of the suspect (auto-inferred from testimonies)
   */
  mbti:
    | 'INTJ'
    | 'INTP'
    | 'ENTJ'
    | 'ENTP'
    | 'INFJ'
    | 'INFP'
    | 'ENFJ'
    | 'ENFP'
    | 'ISTJ'
    | 'ISFJ'
    | 'ESTJ'
    | 'ESFJ'
    | 'ISTP'
    | 'ISFP'
    | 'ESTP'
    | 'ESFP'
    | (string & NonNullable<unknown>);
  /**
   * Zodiac sign of the suspect (auto-inferred from testimonies)
   */
  zodiacSign:
    | 'aries'
    | 'taurus'
    | 'gemini'
    | 'cancer'
    | 'leo'
    | 'virgo'
    | 'libra'
    | 'scorpio'
    | 'sagittarius'
    | 'capricorn'
    | 'aquarius'
    | 'pisces'
    | (string & NonNullable<unknown>);
  /**
   * Alignment of the suspect (auto-inferred from testimonies)
   */
  alignment:
    | 'lawful-good'
    | 'neutral-good'
    | 'chaotic-good'
    | 'lawful-neutral'
    | 'true-neutral'
    | 'chaotic-neutral'
    | 'lawful-evil'
    | 'neutral-evil'
    | 'chaotic-evil'
    | (string & NonNullable<unknown>);
  /**
   * Sexual orientation of the suspect
   * @deprecated No longer included in suspects-extended-info.
   */
  sexualOrientation?: 'straight' | 'gay' | 'bisexual' | 'other' | (string & NonNullable<unknown>);
  /**
   * Ethnicity of the suspect
   */
  ethnicity: string;
  /**
   * Economic class of the suspect
   * @deprecated No longer included in suspects-extended-info.
   */
  economicClass?: 'lower' | 'middle' | 'upper' | (string & NonNullable<unknown>);
  /**
   * Education level of the suspect
   * @deprecated No longer included in suspects-extended-info.
   */
  educationLevel?: 'none' | 'basic' | 'college' | 'high' | (string & NonNullable<unknown>);
  /**
   * Tags for the suspect (e.g. religious, athletic, artistic, drunk, gamer, foodie, etc.)
   */
  tags: string[];
};

/**
 * Internal use for MBTI in TestimonyQuestionCardData
 */
type MBTIType = 'E' | 'I' | 'N' | 'S' | 'F' | 'T' | 'J' | 'P';

/**
 * Internal use for Zodiac Sign in TestimonyQuestionCardData
 */
type ZodiacSign =
  | 'Aries'
  | 'Taurus'
  | 'Gemini'
  | 'Cancer'
  | 'Leo'
  | 'Virgo'
  | 'Libra'
  | 'Scorpio'
  | 'Sagittarius'
  | 'Capricorn'
  | 'Aquarius'
  | 'Pisces';

/**
 * Internal use for Alignment in TestimonyQuestionCardData
 */
type AlignmentType =
  | 'lawful-good'
  | 'neutral-good'
  | 'chaotic-good'
  | 'lawful-neutral'
  | 'neutral-neutral'
  | 'chaotic-neutral'
  | 'lawful-evil'
  | 'neutral-evil'
  | 'chaotic-evil';

/**
 * Dual Relation type used in TestimonyStatementCardData to relate or unrelate MBTI, Zodiac and Alignment types
 */
type DualRelation<T> = {
  related: T[];
  unrelated: T[];
};

/**
 * Testimony Statement Card
 * Used for: testimony-statements
 */
export type TestimonyStatementCardData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * The testimony statement (prefixed with a third person pronoun in context)
   */
  statement: string;
  /**
   * The deck the statement is appropriate for (family-friendly, base, or adult/NSFW)
   */
  deck: 'family' | 'default' | 'adult' | (string & NonNullable<unknown>);
  /**
   * The level of difficulty
   */
  level: number;
  /**
   * Flag indicating if it's nsfw
   */
  nsfw?: boolean;
  /**
   * Flag indicating if the statement is deprecated and shouldn't be used in new testimonies
   */
  deprecated?: boolean;
};

/**
 * Testimony Statement Extended data
 * Used for: testimony-extended-info
 */
export type TestimonyStatementExtendedInfoData = {
  /**
   * Unique identifier for the card
   */
  id: UID;
  /**
   * Personality types related to the question
   */
  mbti?: DualRelation<MBTIType>;
  /**
   * Zodiac signs related to the question
   */
  zodiac?: DualRelation<ZodiacSign>;
  /**
   * Alignment types related to the question
   */
  alignment?: DualRelation<AlignmentType>;
};

/**
 * Complex data structure to store testimony answers for each testimony by each suspect, and a stringified array of number values
 * <testimony-id>: { <suspect-id>: <stringified-array-of-number-values> }
 */
export type TestimonyAnswersData = Record<UID, Record<UID, string>>;

/**
 * MBTI personality types with related testimony question IDs, used as an array in suspect-testimony-crossreference-mbti-pt.json
 */
export type TestimonyCrossReferenceData = {
  id: string;
  name: string;
  description: string;
  relatedTestimonyIds: UID[];
  unrelatedTestimonyIds?: UID[];
};
