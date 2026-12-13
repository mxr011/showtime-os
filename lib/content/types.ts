/**
 * Content model (LAYER 3). Pure types and constants: safe to import anywhere,
 * including client components and Node scripts. No rendering knowledge here:
 * apps decide how a record looks, content only says what it is and where it belongs.
 */

/* ---------------------------------------------------------------- media */

/** `src` is a site path under /public ("/media/...") or an absolute https URL. */
export type ImageMedia = {
  type: "image";
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: string;
};

export type VideoMedia = {
  type: "video";
  src: string;            // H.264 MP4, local or https
  mobileSrc?: string;     // lighter encode for phones
  scrubSrc?: string;      // short-GOP encode for timeline scrubbing (scripts/media.sh scrub)
  peaks?: string;         // waveform JSON {pps, peaks[]} for timelines (npm run probe:media)
  poster: string;         // always required: first paint, reduced motion, fallback
  alt: string;
  width: number;
  height: number;
  duration?: number;      // seconds, used by timelines before metadata loads
  hasAudio?: boolean;
  caption?: string;
  mode?: "loop" | "film";
};

export type AudioMedia = {
  type: "audio";
  src: string;            // AAC/MP3, local or https
  duration: number;       // seconds
  peaks?: string;         // optional pre-computed waveform JSON (/media/...)
};

export type EmbedMedia = {
  type: "embed";
  provider: "vimeo" | "youtube" | "soundcloud" | "mixcloud" | "other";
  url: string;
  poster: string;
  title: string;
  width: number;
  height: number;
};

export type Media = ImageMedia | VideoMedia | EmbedMedia;

/* ---------------------------------------------------------- placement */

/** Apps that can show portfolio work. */
export const WORK_APPS = ["after-effects", "premiere", "photoshop", "illustrator", "experiments"] as const;
export type WorkAppId = (typeof WORK_APPS)[number];

/** Each app's own browser categories (from the brief). */
export const APP_CATEGORIES = {
  "after-effects": ["Motion Design", "Brand Animation", "Typography", "Experimental Motion", "3D", "Commercial Work", "Personal Projects"],
  premiere: ["Commercials", "Music Videos", "Brand Films", "Social Content", "Showreels", "Experimental Films", "Personal Projects"],
  photoshop: ["Key Visuals", "Compositing", "Retouching", "Social Content", "Personal Projects"],
  illustrator: ["Branding", "Logo Systems", "Typography", "Illustration", "Visual Identity", "Vector Experiments"],
  experiments: ["Visual Explorations", "Interactive", "Creative Coding", "Unreleased", "Personal Experiments"],
} as const satisfies Record<WorkAppId, readonly string[]>;

export type AppCategory<A extends WorkAppId> = (typeof APP_CATEGORIES)[A][number];

export type Placement = { [A in WorkAppId]: { app: A; category: AppCategory<A> } }[WorkAppId];

/** Top-level folders of the Creative Archive (File Explorer). */
export const ARCHIVE_FOLDERS = [
  { slug: "commercial-work", label: "Commercial Work" },
  { slug: "personal-projects", label: "Personal Projects" },
  { slug: "experiments", label: "Experiments" },
  { slug: "research", label: "Research" },
] as const;
export type ArchiveFolder = (typeof ARCHIVE_FOLDERS)[number]["slug"];

/* -------------------------------------------------------------- records */

export type Credit = { role: string; name: string; url?: string };

export type Award = { show: string; result: string; category?: string; year: number };

/** Where a record came from. Imported records keep a pointer to their source. */
export type Source =
  | { kind: "original" }
  | { kind: "import"; repo: "project-showtime"; slug: string; importedAt: string };

/** Shared by every content record. */
type Base = {
  slug: string;
  title: string;
  /** development content: shown with a SAMPLE badge, blocked in production */
  sample?: boolean;
  /** validated but hidden everywhere */
  draft?: boolean;
};

/** A portfolio project. One record can appear in several apps. */
export type Work = Base & {
  year: number;
  summary: string;          // ≤ 200 chars
  description: string[];
  role: string[];
  client?: string;
  credits?: Credit[];
  awards?: Award[];
  links?: { label: string; url: string }[];
  tags?: string[];
  featured: boolean;
  order: number;            // unique, ascending
  apps: Placement[];        // at least one
  archive: ArchiveFolder;
  thumbnail: ImageMedia;
  preview?: VideoMedia;     // short silent loop
  media: Media[];           // first item is the main piece
  /** simulated layer/track names that explain how it was built (Ps/Ai/Ae) */
  layers?: string[];
  source: Source;
};

export const DOCUMENT_FOLDERS = [
  { slug: "concepts", label: "Concepts" },
  { slug: "strategies", label: "Strategies" },
  { slug: "notes", label: "Notes" },
] as const;
export type DocumentFolder = (typeof DOCUMENT_FOLDERS)[number]["slug"];

export type DocumentBlock =
  | { type: "heading"; text: string; level?: 1 | 2 | 3 }
  | { type: "paragraph"; text: string }
  | { type: "list"; items: string[]; ordered?: boolean }
  | { type: "quote"; text: string; cite?: string }
  | { type: "image"; image: ImageMedia }
  | { type: "slide"; title: string; body?: string; image?: ImageMedia };

export type DocumentRecord = Base & {
  folder: DocumentFolder;
  category: "Creative Concepts" | "Creative Strategies" | "Campaign Treatments" | "Project Documentation" | "Research" | "Personal Writing" | "Notes";
  format: "word" | "slides" | "pdf" | "notes" | "brief";
  date: string;             // ISO date
  summary: string;
  blocks: DocumentBlock[];
  /** Marlon approved this for public display */
  approved: boolean;
};

export const MUSIC_FOLDERS = [
  { slug: "productions", label: "Productions" },
  { slug: "remixes", label: "Remixes" },
  { slug: "dj-sets", label: "DJ Sets" },
] as const;
export type MusicFolder = (typeof MUSIC_FOLDERS)[number]["slug"];

export type Track = Base & {
  artist: string;
  folder: MusicFolder;
  category: "Original Productions" | "Remixes" | "DJ Edits" | "DJ Mixes" | "Experiments";
  year?: number;
  artwork: ImageMedia;
  /**
   * "owned": Marlon's own production, self-hosted.
   * "refix": Marlon's rework of someone else's song, self-hosted by his decision (13 Dec 2026); `original` credits the source.
   * "embed": other third-party material, via an authorised player only.
   */
  rights: "owned" | "refix" | "embed";
  /** the song a refix is built on */
  original?: { title: string; artist: string };
  audio?: AudioMedia;       // required when rights = "owned" | "refix"
  embed?: EmbedMedia;       // required when rights = "embed"
};

/** True when the track's audio is served from this site. */
export const isSelfHosted = (t: Pick<Track, "rights">) => t.rights !== "embed";

export type Profile = {
  name: string;
  disciplines: string[];
  background: string[];
  skills: string[];
  software: string[];
  experience: { role: string; org: string; years?: string }[];
  location?: string;
  email?: string;
  links: { label: string; url: string }[];
  availability?: string;
  /** main photo of Marlon (About) */
  portrait?: ImageMedia;
  /** more photos from the same shoot */
  photos?: ImageMedia[];
  /** photographer credit, shown under the photos when known */
  photoCredit?: string;
  sample?: boolean;
};

/** Everything the OS knows about, as passed from the server to the client shell. */
export type Catalog = {
  work: Work[];
  documents: DocumentRecord[];
  tracks: Track[];
  profile: Profile;
};
