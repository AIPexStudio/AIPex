export interface PageTab {
  name: string;
  active: boolean;
  href?: string;
  panel?: string;
}

export interface TabGroup {
  signature: string;
  tabs: PageTab[];
}

export interface GroupLock {
  signature: string;
  parent?: string;
}

export interface NavigationState {
  url: string;
  tabs: PageTab[];
  prompt: boolean;
  busy?: boolean;
  pendingTable?: boolean;
  pendingReadout?: boolean;
  dependentChoices?: boolean;
  documentId?: string;
  navSelector?: string;
  signature?: string;
  child?: TabGroup;
  childError?: string;
  untouched?: boolean;
  error?: string;
}

interface TabRequest {
  selector: string;
  groupPath?: GroupLock[];
  deadline: number;
  origin?: string;
  from?: PageTab;
  to?: PageTab;
  confirm?: boolean;
  automatic?: boolean;
  actionId?: string;
  traversalId?: string;
  poll?: { from: PageTab; to: PageTab; url: string; confirmed?: boolean };
}

// Runs in the isolated world. Keep detection and click validation together so
// the second lookup cannot select a different element by its old index.
export function inspectPageTabs(request: TabRequest): NavigationState {
  const url = location.href;
  const state: NavigationState = { url, tabs: [], prompt: false };
  const fail = (error: string) => ({ ...state, error });
  const visible = (el: Element | null): el is HTMLElement => {
    if (
      !(el instanceof HTMLElement) ||
      el.closest('[hidden], [inert], [aria-hidden="true"]')
    )
      return false;
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return (
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      (rect.width > 0 || rect.height > 0)
    );
  };
  const text = (el: HTMLElement) =>
    (el.innerText || el.getAttribute("aria-label") || "")
      .replace(/[\uE000-\uF8FF]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  const disabled = (el: HTMLElement) =>
    el.matches(":disabled, [disabled]") ||
    Boolean(
      el.closest(
        '[aria-disabled="true"], .is-disabled, .layui-disabled, .disabled, .ant-tabs-tab-disabled',
      ),
    );
  if (request.origin && location.origin !== request.origin)
    return fail("Origin changed during extraction");
  if (Date.now() >= request.deadline) return fail("Extraction timed out");

  // A new server document gets its own edit guard. Never infer an untouched
  // view from a URL or the selected CSS class alone.
  const guardKey = Symbol.for("aipex.tabEditGuard");
  let guard = Reflect.get(document, guardKey) as
    | {
        id: string;
        dirty: boolean;
        controller: AbortController;
      }
    | undefined;
  if (
    request.traversalId &&
    request.poll &&
    guard?.id !== request.traversalId
  ) {
    guard?.controller.abort();
    const tracker = {
      id: request.traversalId,
      dirty: false,
      controller: new AbortController(),
    };
    const markEdited = () => {
      tracker.dirty = true;
      tracker.controller.abort();
    };
    for (const event of ["beforeinput", "input", "change", "paste", "drop"])
      document.addEventListener(event, markEdited, {
        capture: true,
        signal: tracker.controller.signal,
      });
    Reflect.set(document, guardKey, tracker);
    guard = tracker;
    setTimeout(
      () => tracker.controller.abort(),
      Math.max(1, request.deadline - Date.now()),
    );
  }
  const untouched = () =>
    !!guard &&
    guard.id === request.traversalId &&
    !guard.dirty &&
    !guard.controller.signal.aborted;
  state.untouched = untouched();

  const findDialogs = () =>
    Array.from(
      document.querySelectorAll<HTMLElement>(
        '.layui-layer-dialog, .el-message-box, .ant-modal-confirm, [role="alertdialog"], [role="dialog"], dialog[open]',
      ),
    )
      .filter(visible)
      .filter((d) =>
        /修改尚未保存|放弃修改|尚未保存.*跳转|未保存.*离开|是否放弃|unsaved\s+changes|discard\s+changes|leave\s+(?:this\s+)?page/i.test(
          text(d),
        ),
      );
  const dialogs = findDialogs();
  state.prompt = dialogs.length > 0;
  if (request.to && state.prompt && !request.confirm)
    return fail("Unsaved changes prompt is open");

  const groups: HTMLElement[][] = [];
  // Keep the explicit or standard group and scan for descendant groups too.
  if (request.selector) {
    groups.push(
      Array.from(
        document.querySelectorAll<HTMLElement>(request.selector),
      ).filter(visible),
    );
  }
  {
    const containers =
      '[role="tablist"], .el-tabs__nav, .layui-tab-title, .ivu-tabs-nav';
    for (const container of document.querySelectorAll<HTMLElement>(
      containers,
    )) {
      if (
        container.closest(
          "table,dialog,[role=dialog],[role=toolbar],.pagination,.layui-laypage,.el-pagination",
        )
      )
        continue;
      const items = Array.from(
        container.querySelectorAll<HTMLElement>(
          '[role="tab"], .el-tabs__item, .layui-tab-title > li, .ivu-tabs-tab',
        ),
      ).filter((el) => el.closest(containers) === container && visible(el));
      if (items.length >= 2) groups.push(items);
    }
  }
  // Some tab implementations omit role=tablist but expose sibling
  // role=tab controls with their own selection or panel association.
  {
    const byParent = new Map<Element, HTMLElement[]>();
    for (const el of document.querySelectorAll<HTMLElement>(
      '[role="tab"][aria-selected], [role="tab"][aria-controls]',
    )) {
      if (!visible(el) || !el.parentElement || el.closest('[role="tablist"]'))
        continue;
      const siblings = byParent.get(el.parentElement) ?? [];
      siblings.push(el);
      byParent.set(el.parentElement, siblings);
    }
    for (const group of byParent.values())
      if (group.length >= 2) groups.push(group);
  }
  const control = (item: HTMLElement) =>
    item.querySelector<HTMLElement>(":scope > a, :scope > button") || item;
  const selectedMarker = (el: HTMLElement) =>
    el.matches(
      '[aria-selected="true"], [aria-current="page"], .is-active, .active, .layui-this, .selected, .cur, .current, .ivu-tabs-tab-active, .ant-tabs-tab-active',
    );
  const selectedItem = (el: HTMLElement, target: HTMLElement) => {
    const selected =
      el.getAttribute("aria-selected") ?? target.getAttribute("aria-selected");
    if (selected !== null) return selected === "true";
    if (
      selectedMarker(el) ||
      selectedMarker(target) ||
      el.parentElement?.matches("li.active, .ant-tabs-tab-active")
    )
      return true;
    const panel =
      el.getAttribute("aria-controls") || target.getAttribute("aria-controls");
    if (panel) return visible(document.getElementById(panel));
    return (
      target instanceof HTMLAnchorElement &&
      !!target.getAttribute("href") &&
      target.href === url
    );
  };
  const actionable = (el: HTMLElement) =>
    el.matches("a, button, [onclick], [role=button], [role=tab]") ||
    typeof el.onclick === "function" ||
    getComputedStyle(el).cursor === "pointer";
  const unsafe = (target: HTMLElement) =>
    target.matches(
      'input, [download], button[type="submit"], button[type="reset"]',
    ) ||
    (target instanceof HTMLButtonElement &&
      !!target.form &&
      target.type !== "button") ||
    (target instanceof HTMLAnchorElement &&
      ((!!target.target && target.target !== "_self") ||
        (!!target.getAttribute("href")?.trim() &&
          !/^javascript:\s*(?:void\(0\))?;?$/i.test(
            target.getAttribute("href")!.trim(),
          ) &&
          (target.origin !== location.origin ||
            !/^https?:$/.test(target.protocol)))));

  const standardCount = groups.length;
  const ambiguityHint =
    "Specify tabSelector or use includeTabs=false to read only the current view.";
  const layout = (items: HTMLElement[]) => {
    const rects = items.map((item) => item.getBoundingClientRect());
    const first = rects[0]!;
    const range = (values: number[]) =>
      Math.max(...values) - Math.min(...values);
    if (range(rects.map((r) => r.top)) <= 16) return "row";
    const uniform = rects.every(
      (r) =>
        r.width > 0 &&
        r.height > 0 &&
        Math.abs(r.width - first.width) <= Math.max(16, first.width * 0.25) &&
        Math.abs(r.height - first.height) <= Math.max(8, first.height * 0.35),
    );
    if (!uniform) return;
    if (
      range(rects.map((r) => r.left)) <= 12 &&
      rects.every(
        (r, i) => !i || r.top >= rects[i - 1]!.top + rects[i - 1]!.height - 3,
      )
    )
      return "column";
    // Wrapped rows must have a common start and the same column positions.
    const cols = rects.findIndex((r) => r.top > first.top + 16);
    if (cols < 2) return;
    if (
      rects.every((r, i) => {
        const col = i % cols;
        const start = rects[i - col]!;
        const prev = rects[i - 1];
        return (
          Math.abs(r.top - start.top) <= 8 &&
          Math.abs(r.left - rects[col]!.left) <= 12 &&
          (!prev ||
            (col
              ? r.left >= prev.left + prev.width - 3
              : r.top >= prev.top + prev.height - 3))
        );
      })
    )
      return "wrapped";
  };
  const contentScope =
    "main,[role=main],[role=tabpanel],.layui-tab-item,.el-tab-pane,.ivu-tabs-tabpane,.tab-pane,.tab-content,.panel-body,.tabs-content,article,section,.main,.content,#content";

  // Custom tab bars need a selected sibling, alignment, and navigation evidence.
  // Do not infer a tab group from a row of action buttons alone.
  const actionName =
    /^(?:(?:view|details|open|save|submit|cancel|delete|remove|send|approve|reject|edit|add|create|new|reset|upload|download|export|import|close|back|next|print|search|logout|sign out)(?:\b|$)|(?:查看|详情|保存|提交|取消|删除|发送|审批|同意|驳回|修改|新增|添加|新建|重置|上传|下载|导出|导入|关闭|返回|下一步|上一步|打印|搜索|查询|退出|确定|确认))/i;
  for (const parent of document.querySelectorAll<HTMLElement>(
    "ul,ol,nav,div",
  )) {
    if (
      parent.childElementCount < 2 ||
      parent.closest(
        '[role="toolbar"],[role="tablist"],[role="menu"],[role="dialog"],dialog,table,.layui-layer,.pagination,.layui-laypage,.el-pagination,.layui-table-page,.ant-pagination',
      ) ||
      parent.querySelector(
        "h1,img,input:not([type=hidden]),textarea,select,form,table,ul,ol,nav",
      ) ||
      !visible(parent)
    )
      continue;
    const top = parent.getBoundingClientRect().top + window.scrollY;
    if (
      top < -40 ||
      (top > Math.max(420, window.innerHeight * 0.5) &&
        !parent.closest(contentScope))
    )
      continue;
    // Empty separators can occupy an entire row or column between tabs.
    // Keep unnamed controls in the candidate so the safety checks reject it.
    const items = Array.from(parent.children)
      .filter(visible)
      .filter(
        (item) =>
          !!text(item) ||
          selectedMarker(item) ||
          typeof item.onclick === "function" ||
          item.matches(
            "a,button,[onclick],[tabindex],[role=button],[role=tab]",
          ) ||
          !!item.querySelector(
            "a,button,[onclick],[tabindex],[role=button],[role=tab]",
          ),
      );
    if (items.length < 2 || items.length > 40) continue;
    if (!layout(items)) continue;
    const names = items.map(text);
    if (
      new Set(names).size !== items.length ||
      names.some((n) => !n || n.length > 60 || actionName.test(n))
    )
      continue;
    const controls = items.map(control);
    if (
      controls.some(unsafe) ||
      controls.filter((c, i) => selectedItem(items[i]!, c)).length !== 1
    )
      continue;
    if (
      controls.filter((c, i) => actionable(c) || actionable(items[i]!)).length *
        2 <
      items.length
    )
      continue;
    if (
      controls.every((c) => c.matches("button,[role=button]")) &&
      !parent.matches("nav,[role=navigation]") &&
      !parent.closest("[role=tabpanel],.tab-pane,.tab-content,.tabs-content") &&
      !controls.some(
        (c) =>
          c.hasAttribute("aria-controls") || c.hasAttribute("aria-selected"),
      )
    )
      continue;
    groups.push(items);
  }
  const describeGroup = (items: HTMLElement[], index: number) => {
    const targets: HTMLElement[] = [];
    const tabs: PageTab[] = [];
    for (const el of items) {
      const name = text(el);
      const target = control(el);
      if (
        !name ||
        disabled(el) ||
        disabled(target) ||
        /^(?:保存|提交|删除|查看|save\b|submit\b|delete\b|view\b)/i.test(
          name,
        ) ||
        el.closest(
          "table,dialog,[role=dialog],[role=toolbar],.pagination,.layui-laypage,.el-pagination",
        )
      )
        continue;
      if (unsafe(target)) continue;
      let href: string | undefined;
      if (target instanceof HTMLAnchorElement) {
        if (target.target && target.target !== "_self") continue;
        const attr = target.getAttribute("href")?.trim();
        if (
          attr &&
          attr !== "#" &&
          !/^javascript:\s*(?:void\(0\))?;?$/i.test(attr)
        ) {
          const dest = new URL(target.href, url);
          if (
            dest.origin !== location.origin ||
            !/^https?:$/.test(dest.protocol)
          )
            continue;
          href = dest.href;
        }
      }
      const panel =
        el.getAttribute("aria-controls") ||
        target.getAttribute("aria-controls") ||
        undefined;
      const active = selectedItem(el, target);
      tabs.push({
        name,
        active,
        ...(href ? { href } : {}),
        ...(panel ? { panel } : {}),
      });
      targets.push(target);
    }

    const container =
      items[0]!.closest<HTMLElement>(
        "[role=tablist],.el-tabs__nav,.layui-tab-title,.ivu-tabs-nav",
      ) ?? items[0]!.parentElement!;
    const explicit = !!request.selector && index === 0;
    const standard = index < standardCount;
    const signature = JSON.stringify([
      explicit ? "explicit" : standard ? "standard" : "custom",
      container.tagName,
      container.getAttribute("role"),
      items.map(text),
    ]);
    const column = items.length > 1 && layout(items) === "column";
    const start = items[0]!.getBoundingClientRect();
    return {
      items,
      container,
      tabs,
      targets,
      signature,
      explicit,
      standard,
      column,
      start,
    };
  };
  type Candidate = ReturnType<typeof describeGroup>;
  const candidates: Candidate[] = [];
  for (const [index, items] of groups.entries()) {
    if (
      !items[0]?.parentElement ||
      candidates.some((existing) =>
        existing.items.some(
          (item) => item.contains(items[0]!) || items[0]!.contains(item),
        ),
      )
    )
      continue;
    const candidate = describeGroup(items, index);
    if (candidate.tabs.length >= 2 || candidate.explicit)
      candidates.push(candidate);
  }
  const activeOf = (group: Candidate) => group.tabs.find((tab) => tab.active);
  const below = (parent: Candidate, child: Candidate) => {
    const owner = activeOf(parent);
    const area = child.container;
    if (
      !owner ||
      parent === child ||
      parent.container === area ||
      area.closest(
        "header,footer,aside,[role=banner],[role=dialog],[role=toolbar],table",
      )
    )
      return false;
    const panel = owner.panel && document.getElementById(owner.panel);
    if (panel) return panel.contains(area);
    if (
      parent.column &&
      !child.column &&
      child.start.left >= parent.start.left + parent.start.width - 4 &&
      child.start.top >= parent.start.top - 48 &&
      child.start.top <= parent.items.at(-1)!.getBoundingClientRect().top + 48
    )
      return true;
    if (
      !(
        parent.container.compareDocumentPosition(area) &
        Node.DOCUMENT_POSITION_FOLLOWING
      )
    )
      return false;
    const scope = area.closest(contentScope);
    if (scope && !scope.contains(parent.container)) return true;
    // Some sites render both bars as siblings. The parent label is repeated
    // on the child bar, including when a different child becomes active.
    if (
      child.tabs.some((tab) => tab.name === owner.name) &&
      child.signature !== parent.signature
    )
      return true;
    return false;
  };
  const direct = (list: Candidate[]) =>
    list.filter((child) => !list.some((parent) => below(parent, child)));
  const pathFor = (item: Element) => {
    const path: string[] = [];
    let node: Element | null = item;
    while (node?.parentElement) {
      path.unshift(
        `:nth-child(${Array.from(node.parentElement.children).indexOf(node) + 1})`,
      );
      node = node.parentElement;
    }
    return [":root", ...path].join(" > ");
  };
  state.navSelector = candidates
    .filter((g) => !g.explicit)
    .flatMap((g) =>
      g.container === document.body ||
      (!g.container.matches(
        "ul,ol,nav,[role=tablist],.el-tabs__nav,.layui-tab-title,.ivu-tabs-nav",
      ) &&
        g.container.children.length !== g.items.length)
        ? g.items.map(pathFor)
        : [pathFor(g.container)],
    )
    .join(",");
  const locked = request.groupPath ?? [];
  let group: Candidate | undefined;
  if (locked.length) {
    for (const lock of locked) {
      const parent: Candidate | undefined = group;
      if (parent && activeOf(parent)?.name !== lock.parent)
        return fail("Parent tab changed during traversal");
      const found: Candidate[] = candidates.filter(
        (g) => g.signature === lock.signature && (!parent || below(parent, g)),
      );
      if (found.length !== 1) {
        if (request.poll && !found.length && !state.prompt) return state;
        return fail(`Tab group changed or became ambiguous. ${ambiguityHint}`);
      }
      group = found[0];
    }
  } else if (request.selector) {
    group = candidates.find((g) => g.explicit);
  } else {
    const upper = direct(candidates);
    const standard = upper.filter((g) => g.standard);
    const preferred = standard.length
      ? standard
      : upper.filter(
          (g) =>
            g.tabs.length >= 3 ||
            g.column ||
            candidates.some((c) => below(g, c)),
        );
    if (preferred.length > 1)
      return fail(`Multiple tab groups found. ${ambiguityHint}`);
    group = preferred[0];
  }
  if (!group) return state;
  const targets = group.targets;
  state.tabs = group.tabs;
  state.signature = group.signature;
  const nested = direct(candidates.filter((g) => below(group!, g)));
  if (nested.length > 1)
    state.childError = `Multiple child tab groups found. ${ambiguityHint}`;
  else if (nested.length === 1) {
    const child = nested[0]!;
    if (
      child.tabs.filter((t) => t.active).length !== 1 ||
      new Set(child.tabs.map((t) => t.name)).size !== child.tabs.length
    )
      state.childError = `Cannot identify a unique child tab. ${ambiguityHint}`;
    else state.child = { signature: child.signature, tabs: child.tabs };
  }
  // A background page can throttle its own timers for a minute or more.
  // Report readiness synchronously. The extension worker owns all waiting.
  if (request.poll && !state.prompt) {
    state.busy =
      document.readyState === "loading" ||
      Array.from(
        document.querySelectorAll(
          ".el-loading-mask, .ant-spin-spinning, .layui-layer-loading, .layui-table-init, .layui-icon-loading",
        ),
      ).some(visible);
    const tables = Array.from(
      document.querySelectorAll<HTMLElement>(".layui-table-view, .el-table"),
    );
    const pending = tables.some((table) => {
      if (
        table.closest("[hidden],[inert]") ||
        getComputedStyle(table).display === "none"
      )
        return false;
      const ready = (el: Element) => visible(el) && !!text(el);
      const rows = table.querySelectorAll(
        ".layui-table-body tbody tr, .el-table__body-wrapper tbody tr",
      );
      if (
        Array.from(rows).some(
          (row) =>
            !row.closest(
              ".layui-table-fixed,.el-table__fixed,.el-table__fixed-right",
            ) && visible(row),
        )
      )
        return false;
      if (
        Array.from(
          table.querySelectorAll(
            ".layui-none, .el-table__empty-text, .layui-laypage, .layui-table-page, .el-pagination",
          ),
        ).some(ready)
      )
        return false;
      const pager = table.nextElementSibling;
      return !(
        pager?.matches(".el-pagination, .layui-laypage") && ready(pager)
      );
    });
    // Some grid libraries create even the first table node asynchronously.
    // In that gap a pair of row actions is stronger evidence than a hidden
    // lay-filter on a form. Never click the actions.
    const hasGridActions = () => {
      const actions = Array.from(
        document.querySelectorAll<HTMLElement>(
          'button, a, [role="button"], [onclick], .layui-btn, .el-button, .btn, input[type=button]',
        ),
      )
        .filter(visible)
        .map((el) =>
          (el instanceof HTMLInputElement ? el.value : text(el))
            .replace(/^[+＋−-]\s*/, "")
            .trim(),
        );
      return (
        actions.some((n) =>
          /^(?:添加|新增|增加|新建|add|new|insert)(?:\s*(?:行|条目|row|item))?$/i.test(
            n,
          ),
        ) &&
        actions.some((n) =>
          /^(?:删除|移除|批量删除|remove|delete)(?:\s*(?:行|条目|row|item))?$/i.test(
            n,
          ),
        )
      );
    };
    const awaitingGrid = () => {
      const placeholders = document.querySelectorAll<HTMLElement>(
        "table[lay-filter], table[lay-data], table[id], table.layui-table, .layui-table-box, .el-table__body-wrapper",
      );
      let weakPlaceholder = false;
      for (const node of placeholders) {
        if (
          node.closest("[hidden], [inert], .layui-table-view, .el-table") ||
          node.querySelector("tbody tr, input, textarea, select")
        )
          continue;
        if (!node.matches("table")) {
          if (visible(node)) return true;
          continue;
        }
        if (
          node.nextElementSibling?.matches(".layui-table-view") ||
          (node.id &&
            tables.some((view) => view.getAttribute("lay-id") === node.id))
        )
          continue;
        if (
          node.matches(
            "[lay-data], .layui-hide[id], .layui-table[lay-filter]",
          ) ||
          node.querySelector("th[lay-data]")
        )
          return true;
        weakPlaceholder = true;
      }
      if (tables.some(visible)) return false;
      // A concealed edit form elsewhere in the DOM must not veto a grid.
      if (
        weakPlaceholder &&
        !Array.from(
          document.querySelectorAll(
            'input:not([type=hidden],[type=button],[type=submit],[type=reset]), textarea, select, [contenteditable="true"]',
          ),
        ).some(visible)
      )
        return true;
      return (
        hasGridActions() &&
        !Array.from(document.querySelectorAll("table tbody tr")).some(visible)
      );
    };
    state.pendingTable = pending || awaitingGrid();

    // A cascaded form can paint checked options first, then mount the
    // dependent picker and finally replace its placeholder with a value.
    // Native controls alone are not a reason to delay a plain form.
    const outsideGrid = (el: Element) =>
      !el.closest(".layui-table-view,.el-table,[hidden],[inert]") &&
      visible(el);
    state.dependentChoices =
      Array.from(
        document.querySelectorAll(
          ".layui-form-checkbox,.el-checkbox-group,.ant-checkbox-group,.ivu-checkbox-group,.layui-input-block:has(input[type=checkbox])",
        ),
      ).some(outsideGrid) &&
      Array.from(
        document.querySelectorAll(
          ".layui-form-radio,.el-radio-group,.ant-radio-group,.ivu-radio-group,[role=radiogroup],.layui-input-block:has(input[type=radio])",
        ),
      ).some(outsideGrid);
    const pickers = document.querySelectorAll<HTMLElement>(
      '.city-picker-span, .city-picker, xm-select, .xm-select, .select2-selection, .ant-select-selector, .el-select__wrapper, [data-toggle="city-picker"], [role=combobox][aria-busy=true]',
    );
    state.pendingReadout = Array.from(pickers).some((picker) => {
      if (!outsideGrid(picker)) return false;
      if (picker.getAttribute("aria-busy") === "true") return true;
      const selected = picker.querySelector<HTMLElement>(
        ".title, .xm-label, .select2-selection__rendered, .ant-select-selection-item, .el-select__selected-item",
      );
      const value =
        picker instanceof HTMLInputElement
          ? picker.value.trim()
          : text(selected || picker);
      return (
        !value ||
        /^(?:请选择|please select|select|choose|--+)[.…。]*$/i.test(value)
      );
    });
  }

  if (
    request.to &&
    new Set(state.tabs.map((tab) => tab.name)).size !== state.tabs.length
  )
    return fail(`Ambiguous tab names. ${ambiguityHint}`);
  if (request.poll?.confirmed && state.prompt) return state;
  const intent = request.poll ?? request;
  if (intent.to && (request.to || state.prompt)) {
    const matches = (item: PageTab, wanted: PageTab) =>
      item.name === wanted.name &&
      (!wanted.href || item.href === wanted.href) &&
      (!wanted.panel || item.panel === wanted.panel);
    const active = state.tabs.filter((t) => t.active);
    if (
      !intent.from ||
      active.length !== 1 ||
      !matches(active[0]!, intent.from)
    )
      return fail("Active tab changed before click");
    const wanted = intent.to;
    const candidates = state.tabs.filter((t) => matches(t, wanted));
    if (candidates.length !== 1 || candidates[0]!.active)
      return fail(`Target tab is missing or ambiguous: ${wanted.name}`);
    const target = targets[state.tabs.indexOf(candidates[0]!)]!;
    const original = group.items.find((item) => control(item) === target);
    const current = group.items.find((item) =>
      selectedItem(item, control(item)),
    );
    const checkTarget = () =>
      !!original &&
      !!current &&
      visible(original) &&
      visible(current) &&
      selectedItem(current, control(current)) &&
      text(current) === intent.from!.name &&
      control(original) === target &&
      target.isConnected &&
      text(original) === wanted.name &&
      !selectedItem(original, target) &&
      !disabled(original) &&
      !disabled(target) &&
      !unsafe(target) &&
      (!wanted.href ||
        (target instanceof HTMLAnchorElement && target.href === wanted.href));
    const defer = (el: HTMLElement, validate: () => boolean) => {
      // Allow executeScript to deliver its result before an MPA navigation.
      const expires = Math.min(request.deadline, Date.now() + 5000);
      const key = Symbol.for("aipex.pendingClick");
      Reflect.set(document, key, request.actionId);
      setTimeout(() => {
        if (Reflect.get(document, key) !== request.actionId) return;
        Reflect.deleteProperty(document, key);
        if (
          Date.now() < expires &&
          location.href === url &&
          el.isConnected &&
          !disabled(el) &&
          checkTarget() &&
          validate()
        )
          el.click();
      }, 0);
    };
    if (request.confirm || state.prompt) {
      if (dialogs.length !== 1 || (request.poll && request.poll.url !== url))
        return fail("Cannot identify a unique unsaved changes prompt");
      const buttons = Array.from(
        dialogs[0]!.querySelectorAll<HTMLElement>("a, button"),
      ).filter(
        (b) =>
          visible(b) &&
          !disabled(b) &&
          !unsafe(b) &&
          !/保存|取消|save|cancel/i.test(text(b)) &&
          /^(确定|确认|放弃|放弃修改|离开|ok|confirm|discard(?: changes)?|leave)$/i.test(
            text(b),
          ),
      );
      if (buttons.length !== 1)
        return fail("Cannot identify a unique discard action");
      // This mark lives on the exact button in the extension's isolated world.
      // Never approve a pre-existing, replaced or unrelated dialog on retry.
      const mark = Symbol.for("aipex.pendingTabSwitch");
      const button = buttons[0]!;
      const key = JSON.stringify([
        url,
        request.selector,
        state.signature,
        active[0],
        candidates[0],
        text(dialogs[0]!),
      ]);
      if (request.poll) {
        Reflect.set(button, mark, {
          key,
          target,
          expires: Date.now() + 300_000,
          dialogText: text(dialogs[0]!),
          buttonText: text(button),
        });
        return state;
      }
      const pending = Reflect.get(button, mark);
      if (
        !request.confirm ||
        pending?.key !== key ||
        pending.target !== target ||
        Date.now() >= pending.expires
      )
        return fail("No matching pending tab switch for this prompt");
      if (Date.now() >= request.deadline) return fail("Extraction timed out");
      Reflect.deleteProperty(button, mark);
      if (request.automatic && !untouched())
        return fail("The visited page was edited");
      defer(button, () => {
        const currentDialogs = findDialogs();
        return (
          currentDialogs.length === 1 &&
          currentDialogs[0] === dialogs[0] &&
          dialogs[0]!.contains(button) &&
          visible(button) &&
          !unsafe(button) &&
          text(dialogs[0]!) === pending.dialogText &&
          text(button) === pending.buttonText &&
          (!request.automatic || untouched())
        );
      });
      return state;
    }
    if (Date.now() >= request.deadline) return fail("Extraction timed out");
    defer(target, () => findDialogs().length === 0);
  }
  return state;
}

export interface Traversal {
  tabId: number;
  selector: string;
  groupPath?: GroupLock[];
  deadline: number;
  signal?: AbortSignal;
  origin?: string;
  waitMs: number;
  dismissUnsavedPrompt: boolean;
  traversalId?: string;
  initialDocumentId?: string;
  freshDocumentId?: string;
}

export function checkDeadline(ctx: Traversal) {
  if (ctx.signal?.aborted || Date.now() >= ctx.deadline)
    throw new Error("Extraction timed out or cancelled");
}

export async function readNavigation(
  ctx: Traversal,
  action: Pick<
    TabRequest,
    "from" | "to" | "confirm" | "poll" | "automatic" | "actionId"
  > = {},
): Promise<NavigationState> {
  checkDeadline(ctx);
  const [res] = await chrome.scripting.executeScript({
    target: { tabId: ctx.tabId },
    func: inspectPageTabs,
    args: [
      {
        selector: ctx.selector,
        groupPath: ctx.groupPath,
        deadline: ctx.deadline,
        ...(ctx.origin ? { origin: ctx.origin } : {}),
        ...(ctx.traversalId ? { traversalId: ctx.traversalId } : {}),
        ...action,
      },
    ],
  });
  checkDeadline(ctx);
  if (!res?.result) throw new Error("Could not read page navigation");
  return { ...res.result, documentId: res.documentId };
}

export function isActive(state: NavigationState, expected: PageTab): boolean {
  const active = state.tabs.filter((t) => t.active);
  const selected = active[0];
  if (!selected) return Boolean(expected.href && state.url === expected.href);
  return (
    active.length === 1 &&
    selected.name === expected.name &&
    (!expected.panel || selected.panel === expected.panel) &&
    (!expected.href || selected.href === expected.href)
  );
}

// Revoke a queued action on cancellation, including when page timers are throttled.
export async function switchPageTab(
  ctx: Traversal,
  from: PageTab,
  to: PageTab,
  resume = false,
) {
  const actionId = crypto.randomUUID();
  const cancel = () => {
    void chrome.scripting
      .executeScript({
        target: { tabId: ctx.tabId },
        args: [actionId],
        func: (id: string) => {
          const key = Symbol.for("aipex.pendingClick");
          if (Reflect.get(document, key) === id)
            Reflect.deleteProperty(document, key);
        },
      })
      .catch(() => {
        /* The previous document may already have unloaded. */
      });
  };
  checkDeadline(ctx);
  ctx.signal?.addEventListener("abort", cancel, { once: true });
  try {
    return await performSwitch(ctx, from, to, resume, actionId);
  } finally {
    ctx.signal?.removeEventListener("abort", cancel);
  }
}

async function performSwitch(
  ctx: Traversal,
  from: PageTab,
  to: PageTab,
  resume: boolean,
  actionId: string,
) {
  const { tabId, waitMs } = ctx;
  if (resume && (!ctx.dismissUnsavedPrompt || ctx.traversalId))
    throw new Error("Unsaved changes prompt is already open");
  const click = await readNavigation(ctx, {
    from,
    to,
    confirm: resume,
    actionId,
  });
  if (click.error) throw new Error(click.error);
  let end = Math.min(ctx.deadline, Date.now() + 15000);
  let softDeadline: number | undefined;
  const mayDismiss =
    !!ctx.traversalId &&
    !!ctx.freshDocumentId &&
    click.documentId === ctx.freshDocumentId &&
    click.documentId !== ctx.initialDocumentId &&
    click.untouched;
  let confirmed = resume;
  let stable: { url: string; since: number } | undefined;
  const poll = { from, to, url: click.url };
  while (Date.now() < end) {
    await new Promise((resolve) => setTimeout(resolve, 150));
    checkDeadline(ctx);
    const tab = await chrome.tabs.get(tabId);
    if (tab.status === "loading") {
      stable = undefined;
      continue;
    }
    let state: NavigationState;
    try {
      state = await readNavigation(ctx, { poll: { ...poll, confirmed } });
    } catch (error) {
      checkDeadline(ctx);
      if ((await chrome.tabs.get(tabId)).status === "loading") {
        stable = undefined;
        continue;
      }
      throw error;
    }
    if (state.error) throw new Error(state.error);
    if (state.prompt) {
      if (confirmed) continue;
      if (
        !mayDismiss ||
        !state.untouched ||
        state.documentId !== click.documentId ||
        !isActive(state, from)
      )
        throw new Error("Unsaved changes prompt blocked tab switch");
      const response = await readNavigation(ctx, {
        from,
        to,
        confirm: true,
        automatic: true,
        actionId,
      });
      if (response.error) throw new Error(response.error);
      confirmed = true;
      stable = undefined;
      continue;
    }
    if (state.busy || !isActive(state, to)) {
      stable = undefined;
      continue;
    }
    if (stable?.url !== state.url)
      stable = { url: state.url, since: Date.now() };
    const now = Date.now();
    const pending = state.pendingTable || state.pendingReadout;
    if ((pending || state.dependentChoices) && softDeadline === undefined) {
      softDeadline = now + 6000;
      // A late grid or picker must not turn a soft wait into a navigation timeout.
      end = Math.min(ctx.deadline, Math.max(end, softDeadline + 500));
    }
    const elapsed = now - stable.since;
    if (elapsed < waitMs + Math.min(300, waitMs)) continue;
    if (
      softDeadline !== undefined &&
      now < softDeadline &&
      (pending || (state.dependentChoices && elapsed < 3600))
    )
      continue;
    ctx.freshDocumentId =
      state.documentId &&
      state.documentId !== click.documentId &&
      state.documentId !== ctx.initialDocumentId &&
      state.untouched
        ? state.documentId
        : undefined;
    return state;
  }
  throw new Error(`Could not verify tab switch to ${to.name}`);
}
