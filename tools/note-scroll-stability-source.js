/*
 * Keeps note viewport persistence separate from editor identity transitions.
 * A Markdown editor can briefly expose no file while its state is being
 * refreshed; that is not a real note switch and must not reset the viewport.
 */
var HandwritingNoteScrollStability = (() => {
  const finiteNonNegative = value => Number.isFinite(value) && value >= 0;

  class Stability {
    static isTransientIdentityGap({ path, lastPath, file, ownsRoot } = {}) {
      return ownsRoot === true
        && path === null
        && typeof lastPath === "string"
        && lastPath !== ""
        && file === null;
    }

    static capture(path, scrollDOM, zoom) {
      if (typeof path !== "string" || path === "" || !scrollDOM) return null;
      if (!(scrollDOM.clientHeight > 0)
        || !finiteNonNegative(scrollDOM.scrollLeft)
        || !finiteNonNegative(scrollDOM.scrollTop)
        || !(Number.isFinite(zoom) && zoom > 0)) return null;
      return { zoom, left: scrollDOM.scrollLeft, top: scrollDOM.scrollTop };
    }
  }

  return Stability;
})();
