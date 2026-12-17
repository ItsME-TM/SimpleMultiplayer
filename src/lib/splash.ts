/**
 * Server-safe pieces of the launch intro (src/components/splash/SplashScreen.tsx). They live outside
 * the client component because the root layout, a server component, inlines the script.
 */

/** sessionStorage key set by the inline head script, so the intro plays once per visit or app launch. */
export const SPLASH_SEEN_KEY = "sm-splash-seen";

/**
 * Runs before the page paints: on a reload or another page in the same tab, hide the intro at once
 * (no flash). A cold launch of the installed app, or a new tab, starts a new session, so it plays then.
 */
/** Set on <html> once the intro has gone; until then no text box may take focus. */
export const SPLASH_DONE_ATTRIBUTE = "data-splash-done";

/**
 * Longest the focus guard can stay on if the intro never reports that it has gone (it fades out
 * at 1.75s by CSS even before React loads), so typing is never blocked for long.
 */
const FOCUS_GUARD_MAX_MS = 2400;

/**
 * Runs before the page paints: on a reload or another page in the same tab, hide the intro at once
 * (no flash). A cold launch of the installed app, or a new tab, starts a new session, so it plays then.
 *
 * While the intro plays it also stops any text box from taking focus, so the phone keyboard can't
 * open over it: not from autofocus as the page loads, not from iPhone putting focus back where it
 * was, not from a tap falling through. The guard is added here, before anything else runs, and
 * removed when the intro marks itself done (or after FOCUS_GUARD_MAX_MS at most).
 */
export const SPLASH_HEAD_SCRIPT = `try{var d=document.documentElement;if(sessionStorage.getItem("${SPLASH_SEEN_KEY}")){d.setAttribute("data-splash","off")}else{sessionStorage.setItem("${SPLASH_SEEN_KEY}","1");var g=function(e){if(d.hasAttribute("${SPLASH_DONE_ATTRIBUTE}")){document.removeEventListener("focusin",g,true);return}var t=e.target;if(t&&(t.tagName==="INPUT"||t.tagName==="TEXTAREA"||t.tagName==="SELECT"||t.isContentEditable)&&t.blur){t.blur()}};document.addEventListener("focusin",g,true);setTimeout(function(){d.setAttribute("${SPLASH_DONE_ATTRIBUTE}","")},${FOCUS_GUARD_MAX_MS})}}catch(e){}`;

/**
 * Set on <html> for a moment after the intro goes, so a tap that skipped it can't fall through
 * to the page below (globals.css turns taps off while it is set).
 */
export const SPLASH_SHIELD_ATTRIBUTE = "data-splash-shield";
