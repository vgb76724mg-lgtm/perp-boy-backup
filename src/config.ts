/** Paste a tip link later. Empty keeps the pint button off the screen. */
export const TIP_JAR_URL = "";

/** Backup copy: share links follow whichever domain the game is served from (Render URL or a custom domain). */
export const PLAY_URL = typeof window !== "undefined" ? window.location.origin : "";

/** LIKE BUTTON (unlock screen): the ONE place for the post's numeric ID (the digits after /status/ in the pinned post's URL).
 *  PLACEHOLDER until Gavin names the post: while this is empty AND no pinned post URL is set in /host, the button uses "PINNED_TWEET_ID_PLACEHOLDER".
 *  X's like intent only pre-fills the like for the user; the game cannot auto-like or verify it, and nothing is gated on it. */
export const PINNED_TWEET_ID = "2132215228838670359";
export const TWEET_ID_PLACEHOLDER = "PINNED_TWEET_ID_PLACEHOLDER";
