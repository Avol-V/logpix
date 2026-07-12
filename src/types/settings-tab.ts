/**
 * Identifiers of the settings-window tabs, in display order. Shared
 * between the window component and the code that opens the window on
 * a specific tab (e.g. the "About logpix" menu item).
 */
export const settingsTabIds = [ 'appearance', 'map', 'photos', 'caching', 'about' ] as const;

/** One tab of the settings window. */
export type SettingsTab = ( typeof settingsTabIds )[number];
