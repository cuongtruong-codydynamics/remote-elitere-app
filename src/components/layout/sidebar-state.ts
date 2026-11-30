export const SIDEBAR_STORAGE_KEY = "rs-sidebar";

/** Applied in <head> so the rail renders at the right width on first paint. */
export const SIDEBAR_INIT_SCRIPT = `(function(){try{if(localStorage.getItem("${SIDEBAR_STORAGE_KEY}")==="collapsed")document.documentElement.dataset.sidebar="collapsed"}catch(_){}})();`;

export function readSidebarCollapsed(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.dataset.sidebar === "collapsed";
}

export function writeSidebarCollapsed(collapsed: boolean) {
  const el = document.documentElement;
  if (collapsed) el.dataset.sidebar = "collapsed";
  else delete el.dataset.sidebar;
  try {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed ? "collapsed" : "expanded");
  } catch {
    // ignore — preference just won't persist
  }
}
