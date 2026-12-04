import "server-only";
import { headers } from "next/headers";
import { isThemeId, type ThemeId } from "tmu-prototype-theme";
import { THEME_PREVIEW_HEADER, themePreview, themeSetting } from "@/lib/settings";

/**
 * The theme for the page being requested: THEME, or, only while THEME_PREVIEW=1, the ?theme=<id> on the
 * page's address. src/middleware.ts copies a valid ?theme= into a request header (and removes any such header
 * a browser sent), because a root layout cannot see the query. "source" tells the sign whether the theme may
 * follow THEME when the server restarts with another one (setting) or was asked for in the address (preview).
 */
export const pageTheme = async (): Promise<{ theme: ThemeId; source: "setting" | "preview" }> => {
  const theme = themeSetting();
  if (!themePreview()) return { theme, source: "setting" };
  const asked = (await headers()).get(THEME_PREVIEW_HEADER);
  return isThemeId(asked) ? { theme: asked, source: "preview" } : { theme, source: "setting" };
};
