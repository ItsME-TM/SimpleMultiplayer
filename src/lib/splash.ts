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
export const SPLASH_HEAD_SCRIPT = `try{var d=document.documentElement;if(sessionStorage.getItem("${SPLASH_SEEN_KEY}")){d.setAttribute("data-splash","off")}else{sessionStorage.setItem("${SPLASH_SEEN_KEY}","1")}}catch(e){}`;

/**
 * Set on <html> for a moment after the intro goes, so a tap that skipped it can't fall through
 * to the page below (globals.css turns taps off while it is set).
 */
export const SPLASH_SHIELD_ATTRIBUTE = "data-splash-shield";
