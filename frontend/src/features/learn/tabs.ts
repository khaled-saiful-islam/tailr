/** Learn's folder tabs, and the ids that tie each tab to its list. */
export type LearnTab = "today" | "saved" | "chats";

export const tabId = (tab: LearnTab) => `learn-tab-${tab}`;
export const panelId = (tab: LearnTab) => `learn-panel-${tab}`;
