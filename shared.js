// Shared constants and helpers used by every page of the add-on.
import OBR from "@owlbear-rodeo/sdk";

export { OBR };

export const NS = "com.campaignfx";
export const CHANNEL = `${NS}/cmd`;
export const MODEL_KEY = `${NS}/model`;
export const CUTSCENE_MODAL = `${NS}/cutscene`;
export const VIEW3D_MODAL = `${NS}/view3d`;

// True when the page is running inside Owlbear Rodeo.
// Outside Owlbear (e.g. opening the page directly) everything runs in demo mode.
export const IN_OBR =
  typeof OBR.isAvailable === "boolean"
    ? OBR.isAvailable
    : new URLSearchParams(location.search).has("obrref");

// Build an absolute URL to another page of this add-on, so it works
// whether the add-on is hosted at a domain root or in a sub-folder (GitHub Pages).
export function pageUrl(file, params = {}) {
  const u = new URL(file, location.href);
  u.search = "";
  for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
  // Owlbear joins paths onto the site's address, so give it "/folder/page.html?..."
  return u.pathname + u.search;
}

// Resolve a file path from config/metadata ("models/knight.glb" or a full https URL).
export function assetUrl(path) {
  return new URL(path, location.href).href;
}

export function whenReady() {
  return new Promise((resolve) => OBR.onReady(resolve));
}
