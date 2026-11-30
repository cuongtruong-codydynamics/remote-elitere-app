// Plain module (not "use client") so the server layout receives real strings.
export const THEME_STORAGE_KEY = "rs-theme";

/**
 * Runs in <head> before first paint so the correct theme class is present
 * on <html> (no light→dark flash). Mirrors ThemeProvider's resolution.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var p=localStorage.getItem("${THEME_STORAGE_KEY}")||"system";var d=p==="dark"||(p==="system"&&matchMedia("(prefers-color-scheme: dark)").matches);var e=document.documentElement;e.classList.toggle("dark",d);e.dataset.theme=d?"dark":"light"}catch(_){}})()`;
