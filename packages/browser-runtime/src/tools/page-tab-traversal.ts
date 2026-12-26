import type {
  ExtractedPageResult,
  ExtractedPageSection,
} from "./extract-page-view";
import {
  checkDeadline,
  type GroupLock,
  isActive,
  type NavigationState,
  type PageTab,
  readNavigation,
  switchPageTab,
  type Traversal,
} from "./page-tabs";

function selected(nav: NavigationState) {
  const choices = nav.tabs.filter((tab) => tab.active);
  if (nav.error || nav.prompt || choices.length !== 1 || !nav.signature)
    throw new Error(
      nav.error ||
        (nav.prompt
          ? "Unsaved changes prompt blocked tab switch"
          : "Cannot identify a unique starting tab"),
    );
  return choices[0]!;
}

export async function traversePageTabs(
  ctx: Traversal,
  root: NavigationState,
  capture: (navSelector?: string) => Promise<ExtractedPageResult>,
): Promise<ExtractedPageResult> {
  const errors: string[] = [];
  const original: { lock: GroupLock; tab: PageTab }[] = [];
  let blocked = false;
  let title: string | undefined;
  const reason = (error: unknown) =>
    error instanceof Error ? error.message : String(error);
  const path: GroupLock[] = [];
  ctx.groupPath = path;

  // Recover from a failed read only when we can still prove which group,
  // document and active item the next click would be applied to.
  async function verify(nav: NavigationState, tab: PageTab) {
    const now = await readNavigation(ctx);
    selected(now);
    if (
      nav.url !== now.url ||
      nav.documentId !== now.documentId ||
      !isActive(now, tab)
    )
      throw new Error("Tab changed during capture");
    return now;
  }

  async function walk(
    nav: NavigationState,
    parent?: string,
    initial = false,
  ): Promise<ExtractedPageSection[]> {
    const start = selected(nav);
    const lock = { signature: nav.signature!, parent };
    path.push(lock);
    if (initial) original.push({ lock, tab: start });
    let current = start;
    let state = nav;
    const sections = new Map<PageTab, ExtractedPageSection>();
    try {
      for (const tab of [start, ...nav.tabs.filter((tab) => tab !== start)]) {
        if (blocked) break;
        const section: ExtractedPageSection = {
          name: tab.name,
          active: tab === start,
          fields: [],
          tables: [],
          headings: [],
          statusMessages: [],
        };
        sections.set(tab, section);
        try {
          checkDeadline(ctx);
          if (current !== tab) {
            state = await switchPageTab(ctx, current, tab);
            current = tab;
          }
          section.url = state.url;
          if (state.childError) throw new Error(state.childError);
          const child = state.child;
          if (child) {
            const childLock = { signature: child.signature, parent: tab.name };
            const childState = await readNavigation({
              ...ctx,
              groupPath: [...path, childLock],
            });
            if (
              childState.url !== state.url ||
              childState.documentId !== state.documentId
            )
              throw new Error("Page changed before reading child tabs");
            section.subSections = await walk(
              childState,
              tab.name,
              initial && tab === start,
            );
            if (!blocked) {
              state = await readNavigation(ctx);
              selected(state);
              if (!isActive(state, tab))
                throw new Error("Parent tab changed during capture");
            }
          } else {
            const view = await capture(state.navSelector);
            if (view.url !== state.url)
              throw new Error("Page changed during capture");
            state = await verify(state, tab);
            title ??= view.title;
            Object.assign(section, {
              fields: view.fields ?? [],
              tables: view.tables ?? [],
              headings: view.headings ?? [],
              statusMessages: view.statusMessages ?? [],
              contentBlocks: view.contentBlocks,
              rawText: view.rawText,
            });
          }
        } catch (error) {
          section.error = reason(error);
          errors.push(`${tab.name}: ${section.error}`);
          try {
            state = await verify(state, current);
          } catch {
            blocked = true;
          }
        }
      }
    } finally {
      try {
        if (!blocked && current !== start) {
          await switchPageTab(ctx, current, start);
        }
      } catch (error) {
        blocked = true;
        errors.push(`Failed to restore starting tab: ${reason(error)}`);
      } finally {
        path.pop();
      }
    }
    return nav.tabs.flatMap((tab) => sections.get(tab) ?? []);
  }

  const sections = await walk(root, undefined, true);
  // Returning to a parent can create a new document with the default child
  // selected. Replay only the original, verified path in that case.
  if (!blocked) {
    try {
      for (const { lock, tab } of original) {
        path.push(lock);
        const state = await readNavigation(ctx);
        const active = selected(state);
        if (!isActive(state, tab)) {
          if (path.length === 1) throw new Error("Starting tab changed");
          await switchPageTab(ctx, active, tab);
        }
      }
    } catch (error) {
      blocked = true;
      errors.push(`Failed to restore starting tab: ${reason(error)}`);
    } finally {
      path.length = 0;
    }
  }
  return {
    success: !errors.length,
    mode: "multi-tab",
    tabId: ctx.tabId,
    title,
    url: root.url,
    tabs: root.tabs,
    sections,
    restored: !blocked,
    ...(errors.length ? { error: errors.join("; ") } : {}),
  };
}
