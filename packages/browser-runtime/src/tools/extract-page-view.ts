import type { PageTab } from "./page-tabs";

export interface SingleViewOptions {
  navSelector?: string;
  rootSelector: string;
  includeRawText: boolean;
}

interface ExtractedOption {
  label: string;
  checked: boolean | "mixed";
  disabled: boolean;
}

export interface ExtractedField {
  type: string;
  label: string;
  value?: string;
  length?: number;
  placeholder?: string;
  checked?: boolean | "mixed" | string[];
  selectedLabels?: string[];
  options?: ExtractedOption[];
  disabled?: boolean;
  readonly?: boolean;
}

interface ExtractedTable {
  type: "el-table" | "layui-table" | "table";
  headers: string[];
  rows: string[][];
  emptyText?: string;
}

export interface ExtractedPageSection {
  name?: string;
  active?: boolean;
  url?: string;
  headings: string[];
  statusMessages: string[];
  fields: ExtractedField[];
  tables: ExtractedTable[];
  rawText?: string;
  contentBlocks?: string[];
  subSections?: ExtractedPageSection[];
  error?: string;
}

export interface ExtractedPageResult {
  success: boolean;
  mode?: "single" | "multi-tab";
  format?: "json" | "markdown";
  tabId?: number;
  title?: string;
  url?: string;
  tabs?: PageTab[];
  restored?: boolean;
  headings?: string[];
  statusMessages?: string[];
  fields?: ExtractedField[];
  tables?: ExtractedTable[];
  rawText?: string;
  contentBlocks?: string[];
  sections?: ExtractedPageSection[];
  markdown?: string;
  error?: string;
}

// ── Self-contained scripts injected via chrome.scripting.executeScript ──────

export function extractSingleViewScript(
  options: SingleViewOptions,
): ExtractedPageResult {
  const visited = new WeakSet<Document>();
  const readDocument = (
    document: Document,
    options: SingleViewOptions,
  ): ExtractedPageResult => {
    visited.add(document);
    const window = document.defaultView;
    if (!window) return { success: false, error: "Missing document window" };
    // Constructors are realm-specific, including for same-origin frames.
    const {
      HTMLElement,
      HTMLInputElement,
      HTMLTextAreaElement,
      HTMLSelectElement,
      Node,
    } = window;
    const root = options.rootSelector
      ? document.querySelector<HTMLElement>(options.rootSelector)
      : document.body;
    if (!root)
      return { success: false, error: "No element matches rootSelector" };
    const within = (selector: string): Element[] => [
      ...(root.matches(selector) ? [root] : []),
      ...root.querySelectorAll(selector),
    ];
    const isInsideNav = (el: Element) =>
      Boolean(
        el.closest(
          '[role="tablist"], .el-tabs__nav, .layui-tab-title, .ivu-tabs-nav',
        ) ||
          (options.navSelector && el.closest(options.navSelector)),
      );
    const inScope = (el: Element | null | undefined): el is Element =>
      Boolean(el && root.contains(el));
    const inputValue = (input: HTMLInputElement) =>
      input.type === "password" ? "*".repeat(input.value.length) : input.value;
    const normalize = (str: string | null | undefined): string =>
      (str || "")
        .replace(/[\uE000-\uF8FF]/g, "")
        .replace(/\s+/g, " ")
        .trim();

    const cleanLabel = (str: string | null | undefined): string =>
      normalize(str)
        .replace(/^[\s*,，、]+/, "")
        .replace(/[:：]\s*$/, "")
        .trim();

    // In a background tab the first frame of an entrance animation may
    // remain frozen even after the browser has laid out the dialog text.
    const transparent = (el: HTMLElement, style: CSSStyleDeclaration) =>
      style.opacity === "0" &&
      !(
        document.hidden &&
        style.animationName &&
        style.animationName !== "none" &&
        el
          .getAnimations?.()
          .some(
            ({ effect }) =>
              effect instanceof window.KeyframeEffect &&
              Number(effect.getKeyframes().at(-1)?.opacity) > 0,
          )
      );
    const isVisible = (el: Element | null): el is HTMLElement => {
      if (!(el instanceof HTMLElement)) return false;
      if (el.closest('[hidden],[inert],[aria-hidden="true"]')) {
        return false;
      }
      const style = window.getComputedStyle(el);
      if (
        style.display === "none" ||
        style.visibility === "hidden" ||
        transparent(el, style)
      ) {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 || rect.height > 0;
    };

    const getPairedLayuiInput = (el: Element): HTMLInputElement | null => {
      const prev = el.previousElementSibling;
      if (
        el.matches(
          ".layui-form-checkbox, .layui-form-radio, .layui-form-switch",
        ) &&
        inScope(prev) &&
        prev instanceof HTMLInputElement &&
        (prev.type === "checkbox" || prev.type === "radio")
      ) {
        return prev;
      }
      return null;
    };

    const isControlDisabled = (el: Element): boolean => {
      if (el.getAttribute("aria-disabled") === "true") return true;
      const c = el.classList;
      if (
        c.contains("is-disabled") ||
        c.contains("layui-disabled") ||
        c.contains("layui-checkbox-disbaled") ||
        c.contains("layui-radio-disbaled") ||
        c.contains("ant-checkbox-wrapper-disabled") ||
        c.contains("ant-radio-wrapper-disabled") ||
        c.contains("ant-switch-disabled") ||
        c.contains("ivu-checkbox-wrapper-disabled") ||
        c.contains("ivu-radio-wrapper-disabled")
      ) {
        return true;
      }
      if (
        el.matches(":disabled") ||
        ("disabled" in el && Boolean((el as HTMLInputElement).disabled))
      ) {
        return true;
      }
      const inner = el.querySelector(
        'input[type="checkbox"], input[type="radio"]',
      ) as HTMLInputElement | null;
      if (inner?.disabled) return true;
      const sibling = getPairedLayuiInput(el);
      if (sibling?.disabled) return true;
      return false;
    };

    const getControlChecked = (el: Element): boolean | "mixed" => {
      const ariaChecked = el.getAttribute("aria-checked");
      if (ariaChecked === "mixed") return "mixed";
      if (ariaChecked === "true") return true;
      if (ariaChecked === "false") return false;

      const innerInputWrap = el.querySelector(
        ".el-checkbox__input, .el-radio__input, .ant-checkbox, .ant-radio, .ivu-checkbox, .ivu-radio",
      );
      const classes = [
        el.classList,
        innerInputWrap ? innerInputWrap.classList : null,
      ].filter(Boolean) as DOMTokenList[];

      if (classes.some((c) => c.contains("is-indeterminate"))) {
        return "mixed";
      }
      if (
        classes.some(
          (c) =>
            c.contains("is-checked") ||
            c.contains("layui-form-checked") ||
            c.contains("layui-form-radioed") ||
            c.contains("layui-form-onswitch") ||
            c.contains("ant-checkbox-wrapper-checked") ||
            c.contains("ant-checkbox-checked") ||
            c.contains("ant-radio-wrapper-checked") ||
            c.contains("ant-radio-checked") ||
            c.contains("ant-switch-checked") ||
            c.contains("ivu-checkbox-wrapper-checked") ||
            c.contains("ivu-checkbox-checked") ||
            c.contains("ivu-radio-wrapper-checked") ||
            c.contains("ivu-radio-checked") ||
            c.contains("ivu-switch-checked"),
        )
      ) {
        return true;
      }

      const nativeInput =
        el instanceof HTMLInputElement
          ? el
          : (el.querySelector(
              'input[type="checkbox"], input[type="radio"]',
            ) as HTMLInputElement | null) || getPairedLayuiInput(el);
      if (nativeInput) {
        if (nativeInput.indeterminate) return "mixed";
        return nativeInput.checked;
      }

      return false;
    };

    const covered = new WeakSet<Node>();
    const getOptionLabel = (el: Element): string => {
      const sibling = getPairedLayuiInput(el);
      if (
        el.classList.contains("layui-form-checkbox") ||
        el.classList.contains("layui-form-radio")
      ) {
        const spanOrDiv = el.querySelector("span, div");
        const txt = normalize(spanOrDiv?.textContent || el.textContent);
        if (txt) return txt;
        const titleAttr = sibling?.getAttribute("title");
        if (titleAttr && normalize(titleAttr)) {
          return normalize(titleAttr);
        }
      }

      const labelNode = el.querySelector(
        ".el-checkbox__label, .el-radio__label, .ant-checkbox-wrapper > span:last-child, .ant-radio-wrapper > span:last-child",
      );
      if (labelNode && normalize(labelNode.textContent)) {
        return normalize(labelNode.textContent);
      }
      if (el instanceof HTMLInputElement) {
        const linked = Array.from(el.labels ?? []).find(
          (l) => l.htmlFor && inScope(l),
        );
        const explicit = normalize(linked?.textContent);
        if (explicit) return explicit;
        // Option text can be a bare text node. Never cross another option
        // (or search backwards) to supply a missing label.
        const wrapper = el.closest("label,em,span");
        if (inScope(wrapper)) {
          const parts: string[] = [];
          for (
            let node: Node | null = el;
            node && node !== wrapper;
            node = node.parentNode
          ) {
            for (let next = node.nextSibling; next; next = next.nextSibling) {
              if (next instanceof HTMLElement) {
                if (
                  next.matches("input,select,textarea,button,label,br") ||
                  next.querySelector("input,select,textarea")
                )
                  break;
                if (!isVisible(next)) continue;
              }
              if (
                next.nodeType === Node.TEXT_NODE ||
                next instanceof HTMLElement
              )
                parts.push(next.textContent || "");
            }
            if (parts.length && normalize(parts.join(""))) break;
          }
          const label = normalize(parts.join(""));
          if (label) return label;
          if (
            wrapper.matches("label") &&
            wrapper.querySelectorAll("input").length === 1
          )
            return (
              normalize(wrapper.textContent) ||
              normalize(el.getAttribute("aria-label") || el.title)
            );
        }
        const next = el.nextSibling;
        if (
          inScope(el.parentElement) &&
          next?.nodeType === Node.TEXT_NODE &&
          normalize(next.nodeValue)
        )
          return normalize(next.nodeValue);
        return normalize(el.getAttribute("aria-label") || el.title);
      }
      const wrappingLabel = el.closest("label");
      if (inScope(wrappingLabel) && normalize(wrappingLabel.textContent)) {
        return normalize(wrappingLabel.textContent);
      }
      return normalize(
        el.getAttribute("aria-label") ||
          el.getAttribute("title") ||
          sibling?.getAttribute("title") ||
          el.textContent ||
          "",
      );
    };

    const LABEL_SEL =
      ".layui-form-label, .el-form-item__label, .ivu-form-item-label, .ant-form-item-label label, .ant-form-item-label";

    const findFieldLabel = (
      el: Element,
      marks: Set<Node> | WeakSet<Node> = covered,
    ): string => {
      const layuiInline = el.closest(".layui-inline");
      if (inScope(layuiInline)) {
        const lbl = layuiInline.querySelector(LABEL_SEL);
        if (lbl && normalize(lbl.textContent)) {
          marks.add(lbl);
          return cleanLabel(lbl.textContent);
        }
      }

      const formItem = el.closest(
        ".layui-form-item, .el-form-item, .ivu-form-item, .ant-form-item",
      );
      if (inScope(formItem)) {
        const labelEl = formItem.querySelector(LABEL_SEL);
        if (labelEl && normalize(labelEl.textContent)) {
          marks.add(labelEl);
          return cleanLabel(labelEl.textContent);
        }
      }

      if (el instanceof HTMLElement && el.id) {
        const linked = Array.from(document.querySelectorAll("label[for]")).find(
          (label) => label.getAttribute("for") === el.id,
        );
        if (inScope(linked) && normalize(linked.textContent)) {
          marks.add(linked);
          return cleanLabel(linked.textContent);
        }
      }

      const ariaLabel = el.getAttribute("aria-label");
      if (ariaLabel && normalize(ariaLabel)) {
        return cleanLabel(ariaLabel);
      }

      const labelledBy = el.getAttribute("aria-labelledby");
      if (labelledBy) {
        const text = labelledBy
          .split(/\s+/)
          .map((id) => document.getElementById(id))
          .filter((node): node is HTMLElement => inScope(node))
          .map((el) => {
            marks.add(el);
            return normalize(el.textContent);
          })
          .filter(Boolean)
          .join(" ");
        if (text) return cleanLabel(text);
      }

      const wrap = el.closest("label");
      if (inScope(wrap)) {
        const copy = wrap.cloneNode(true) as Element;
        for (const child of copy.querySelectorAll(
          "textarea,select,script,style,[hidden]",
        ))
          child.remove();
        const text = cleanLabel(copy.textContent);
        if (text) return text;
      }
      for (const label of [
        el.previousElementSibling,
        el.parentElement?.previousElementSibling,
      ]) {
        if (
          !inScope(label) ||
          !isVisible(label) ||
          inChrome(label) ||
          label.matches(
            "a,button,[role=button],.help-block,.error-msg,[aria-live]",
          ) ||
          label.querySelector(
            "button,a,input:not([type=hidden]),select,textarea,[role=button]",
          ) ||
          (!(el instanceof HTMLTextAreaElement) &&
            (!label.matches(
              "label,span,strong,b,em,div,dt,th,td,.control-label,.field-label,.form-label",
            ) ||
              label.querySelector("p,li,h1,h2,h3,h4,h5,h6")))
        )
          continue;
        const name = cleanLabel(label.innerText);
        if (!name || name.length > 40) continue;
        if (
          label.matches(
            "label,span,strong,b,em,dt,th,td,.control-label,.field-label,.form-label,.label",
          ) ||
          (el instanceof HTMLTextAreaElement && label.parentElement !== root) ||
          (label.parentElement !== root &&
            label.parentElement?.querySelectorAll("input,select,textarea")
              .length === 1)
        )
          marks.add(label);
        return name;
      }

      const placeholder = el.getAttribute("placeholder");
      if (placeholder && normalize(placeholder)) {
        return cleanLabel(placeholder);
      }

      return "";
    };

    const visitedControls = new WeakSet<Element>();
    const fields: ExtractedField[] = [];

    const chromeSelector =
      "header,footer,nav,[role=banner],[role=navigation],[role=contentinfo],.header,.footer,#header,#footer,.site-header,.site-footer,.page-header,.page-footer,.navbar,.breadcrumb,.pagination,.layui-laypage,.layui-table-page,.el-pagination,.ant-pagination,[aria-hidden=true]";
    const inChrome = (el: Element) =>
      isInsideNav(el) || !!el.closest(chromeSelector);
    // Keep metadata available to JSON clients. Prose, including headings
    // and status rows, is emitted once in document order below.
    const headings: string[] = [];
    const statusMessages: string[] = [];

    // 3. Checkbox / Radio groups (Element-UI, AntD, iView, ARIA, Layui)
    // A nearby caption may supersede a shared heading later. Only the
    // final label is represented in the fields, so defer marking its source.
    const groupLabels = new WeakSet<Node>();
    const groupAnchors = new Map<
      ExtractedField,
      { first: Element; original: string; marks: Set<Node> }
    >();
    const addGroup = (
      first: Element,
      marks: Set<Node>,
      field: ExtractedField,
    ) => {
      for (const label of marks) groupLabels.add(label);
      groupAnchors.set(field, { first, original: field.label, marks });
      fields.push(field);
    };
    const emitGroup = (
      group: Element,
      isRadio: boolean,
      itemSelector: string,
    ) => {
      if (
        !isVisible(group) ||
        isInsideNav(group) ||
        group.closest(".el-table,.layui-table-view")
      )
        return;
      if (visitedControls.has(group)) return;
      const items = Array.from(group.querySelectorAll(itemSelector)).filter(
        (item) => isVisible(item),
      );
      if (!items.length) return;

      visitedControls.add(group);
      const optionsList: ExtractedOption[] = [];
      const checkedLabels: string[] = [];
      items.forEach((item) => {
        covered.add(item);
        visitedControls.add(item);
        item.querySelectorAll("input").forEach((inp) => {
          visitedControls.add(inp);
        });
        const sibling = getPairedLayuiInput(item);
        if (sibling) visitedControls.add(sibling);
        const label = getOptionLabel(item);
        const checked = getControlChecked(item);
        const disabled = isControlDisabled(item);
        optionsList.push({ label, checked, disabled });
        if (checked === true) {
          checkedLabels.push(label);
        }
      });

      const marks = new Set<Node>();
      addGroup(items[0]!, marks, {
        type: isRadio ? "radio-group" : "checkbox-group",
        label: findFieldLabel(group, marks),
        checked: checkedLabels,
        options: optionsList,
        disabled:
          optionsList.length > 0 && optionsList.every((o) => o.disabled)
            ? true
            : undefined,
      });
    };

    within(
      '.el-checkbox-group, .el-radio-group, .ant-checkbox-group, .ant-radio-group, .ivu-checkbox-group, .ivu-radio-group, [role="radiogroup"]',
    ).forEach((group) => {
      const isRadio =
        group.classList.contains("el-radio-group") ||
        group.classList.contains("ant-radio-group") ||
        group.classList.contains("ivu-radio-group") ||
        group.getAttribute("role") === "radiogroup";
      const itemSelector = isRadio
        ? '.el-radio, .ant-radio-wrapper, .ivu-radio-wrapper, [role="radio"]'
        : '.el-checkbox, .ant-checkbox-wrapper, .ivu-checkbox-wrapper, [role="checkbox"]';
      emitGroup(group, isRadio, itemSelector);
    });

    // Layui checkbox / radio groups inside .layui-input-block / .layui-input-inline
    within(".layui-input-block, .layui-input-inline").forEach((group) => {
      const hasCheckboxes =
        group.querySelectorAll(".layui-form-checkbox").length > 0;
      const hasRadios = group.querySelectorAll(".layui-form-radio").length > 0;
      if (hasCheckboxes && !hasRadios) {
        emitGroup(group, false, ".layui-form-checkbox");
      } else if (hasRadios && !hasCheckboxes) {
        emitGroup(group, true, ".layui-form-radio");
      }
    });

    // 4. Individual controls in DOM order
    const controlSelector = [
      ".layui-form-checkbox",
      ".layui-form-radio",
      ".layui-form-switch",
      ".el-checkbox",
      ".el-radio",
      ".el-switch",
      ".ant-checkbox-wrapper",
      ".ant-radio-wrapper",
      ".ant-switch",
      ".ivu-checkbox-wrapper",
      ".ivu-radio-wrapper",
      ".ivu-switch",
      '[role="checkbox"]',
      '[role="radio"]',
      '[role="switch"]',
      "input",
      "textarea",
      "select",
      '[contenteditable="true"]',
    ].join(", ");

    const choices = 'input[type="radio"],input[type="checkbox"]';
    const nativeGroups = new Map<Element, Map<string, HTMLInputElement[]>>();
    const byFirst = new Map<Element, HTMLInputElement[]>();
    const adjacent = new Map<Element, HTMLInputElement[]>();
    for (const input of within(choices)) {
      if (
        !(input instanceof HTMLInputElement) ||
        visitedControls.has(input) ||
        isInsideNav(input) ||
        input.closest(
          ".el-table,.layui-table-view,.el-checkbox,.el-radio,.ant-radio-wrapper,.ant-checkbox-wrapper,.ivu-checkbox-wrapper,.ivu-radio-wrapper,[role=switch]",
        ) ||
        input.nextElementSibling?.matches(
          ".layui-form-checkbox,.layui-form-radio,.layui-form-switch",
        ) ||
        (!isVisible(input.closest("label")) && !isVisible(input))
      )
        continue;
      const wrapper = input.closest("label,em,span");
      const local =
        inScope(wrapper) && wrapper.querySelectorAll(choices).length === 1
          ? wrapper.parentElement
          : input.parentElement;
      const group = input.closest(
        "fieldset,[role=group],[role=radiogroup],.form-group,.form-item,.layui-form-item,.form-row,tr",
      );
      if (
        input.type === "checkbox" &&
        inScope(local) &&
        local !== document.body &&
        (inScope(wrapper) || local.matches("fieldset,[role=group]"))
      ) {
        const bucket = adjacent.get(local) ?? [];
        bucket.push(input);
        adjacent.set(local, bucket);
      }
      const owner = input.name
        ? inScope(group)
          ? group
          : input.form || root
        : (local ?? root);
      const groups =
        nativeGroups.get(owner) ?? new Map<string, HTMLInputElement[]>();
      nativeGroups.set(owner, groups);
      const key = `${input.type}:${input.name}`;
      const members = groups.get(key) ?? [];
      members.push(input);
      groups.set(key, members);
    }
    for (const groups of nativeGroups.values())
      for (const members of groups.values()) {
        if (members.length < 2) continue;
        byFirst.set(members[0]!, members);
        for (const member of members) visitedControls.add(member);
      }
    // A set of sibling choices may use a different submitted key for
    // each checkbox. Never merge already matched groups or separate forms.
    for (const members of adjacent.values()) {
      if (
        members.length < 2 ||
        members.some(
          (m) => visitedControls.has(m) || m.form !== members[0]?.form,
        )
      )
        continue;
      byFirst.set(members[0]!, members);
      for (const item of members) visitedControls.add(item);
    }
    const groupTitle = (members: HTMLInputElement[], marks: Set<Node>) => {
      const first = members[0]!;
      let box: Element | null = first.parentElement;
      while (inScope(box) && !members.every((m) => box?.contains(m)))
        box = box.parentElement;
      if (!inScope(box)) return first.name;
      const linkedOption = (node: Element) =>
        node.matches("label[for]") &&
        !!(node as HTMLLabelElement).control?.matches(choices);
      const caption = (node: Element | null) => {
        if (
          !inScope(node) ||
          !isVisible(node) ||
          isInsideNav(node) ||
          linkedOption(node) ||
          node.matches("input,button,select,textarea") ||
          node.querySelector("input:not([type=hidden]),select,textarea,button")
        )
          return "";
        const name = cleanLabel(node.innerText || node.textContent);
        return name.length <= 140 && /[\p{L}\p{N}]/u.test(name) ? name : "";
      };
      // Only look for a group heading before the first choice. Prefer
      // inline captions over the shared heading of a surrounding section.
      const leadingCaption = (branch: Element) => {
        const parts: string[] = [];
        const sources: Node[] = [];
        for (
          let prev = branch.previousSibling;
          prev;
          prev = prev.previousSibling
        ) {
          if (prev.nodeType === Node.TEXT_NODE) {
            const text = normalize(prev.textContent);
            if (
              prev.previousSibling instanceof HTMLElement &&
              prev.previousSibling.matches(choices)
            )
              break;
            if (text) {
              parts.unshift(text);
              sources.push(prev);
            }
            continue;
          }
          if (!(prev instanceof HTMLElement)) continue;
          if (
            linkedOption(prev) ||
            prev.matches("input:not([type=hidden]),select,textarea,button") ||
            prev.querySelector(
              "input:not([type=hidden]),select,textarea,button",
            )
          )
            break;
          const part = caption(prev);
          if (!part) continue;
          const newLine = prev.matches(
            "h1,h2,h3,h4,h5,dt,th,td,li,p,div,legend,section,article",
          );
          if (parts.length && newLine) break;
          parts.unshift(part);
          sources.push(prev);
          if (newLine || prev.matches("label")) break;
        }
        const name = cleanLabel(parts.join(" "));
        if (name.length > 140 || !/[\p{L}\p{N}]/u.test(name)) return "";
        for (const source of sources) marks.add(source);
        return name;
      };
      for (
        let level = 0;
        level < 5 && inScope(box);
        level++, box = box.parentElement
      ) {
        const aria =
          box.getAttribute("aria-label") ||
          box
            .getAttribute("aria-labelledby")
            ?.split(/\s+/)
            .map((id) => caption(document.getElementById(id)))
            .join(" ");
        if (aria) return cleanLabel(aria);
        const branch = Array.from(box.children).find((child) =>
          child.contains(first),
        );
        const lead = branch && leadingCaption(branch);
        if (lead) return lead;
        const source = box.querySelector(
          `:scope > :is(legend,label,.control-label,.field-label,.form-label,.title,dt,th,${LABEL_SEL})`,
        );
        const label = caption(source);
        if (label && source) {
          marks.add(source);
          return label;
        }
        if (
          box === root ||
          box.matches("form,fieldset,[role=group],[role=radiogroup],tr")
        )
          break;
      }
      return first.name;
    };
    const placeholder =
      /^(?:[-–—]*\s*(?:请选择\S{0,8}|please\s+select(?:\s+\w+){0,3}|select(?:\s+\w+){0,2}|choose(?:\s+\w+){0,2})\s*[.…。–—-]*|--+)$/i;
    const selectedValues = (select: HTMLSelectElement) =>
      Array.from(select.selectedOptions).filter(
        (opt) => !placeholder.test(normalize(opt.label)),
      );
    const tableFields = new WeakMap<Element, ExtractedField>();
    const readControl = (el: Element) => {
      const members = byFirst.get(el);
      if (members) {
        const options = members.map((input) => ({
          label: getOptionLabel(input),
          checked: getControlChecked(input),
          disabled: isControlDisabled(input),
        }));
        const marks = new Set<Node>();
        addGroup(members[0]!, marks, {
          type: `${members[0]!.type}-group`,
          label: groupTitle(members, marks),
          checked: options
            .filter((item) => item.checked === true)
            .map((item) => item.label),
          options,
          disabled: options.every((item) => item.disabled),
        });
        return;
      }
      if (visitedControls.has(el) || isInsideNav(el)) return;
      if (inScope(el.closest(".el-table, .layui-table-view"))) return;

      const isCustomCheckbox =
        el.classList.contains("layui-form-checkbox") ||
        el.classList.contains("el-checkbox") ||
        el.classList.contains("ant-checkbox-wrapper") ||
        el.classList.contains("ivu-checkbox-wrapper") ||
        el.getAttribute("role") === "checkbox";
      const isCustomRadio =
        el.classList.contains("layui-form-radio") ||
        el.classList.contains("el-radio") ||
        el.classList.contains("ant-radio-wrapper") ||
        el.classList.contains("ivu-radio-wrapper") ||
        el.getAttribute("role") === "radio";
      const isCustomSwitch =
        el.classList.contains("layui-form-switch") ||
        el.classList.contains("el-switch") ||
        el.classList.contains("ant-switch") ||
        el.classList.contains("ivu-switch") ||
        el.getAttribute("role") === "switch";

      if (isCustomCheckbox || isCustomRadio || isCustomSwitch) {
        if (!isVisible(el)) return;
        visitedControls.add(el);
        el.querySelectorAll("input").forEach((inp) => {
          visitedControls.add(inp);
        });
        const sibling = getPairedLayuiInput(el);
        if (sibling) visitedControls.add(sibling);
        const checked = getControlChecked(el);
        const optLabel = getOptionLabel(el);
        const fieldLabel = el.closest(
          ".layui-inline,.layui-form-item,.el-form-item,.ivu-form-item,.ant-form-item",
        )
          ? findFieldLabel(el)
          : "";
        fields.push({
          type: isCustomSwitch
            ? "switch"
            : isCustomRadio
              ? "radio"
              : "checkbox",
          label:
            fieldLabel && fieldLabel !== optLabel
              ? `${fieldLabel} - ${optLabel}`
              : optLabel || fieldLabel,
          checked,
          disabled: isControlDisabled(el),
        });
        return;
      }

      if (el instanceof HTMLInputElement) {
        const inputType = (el.type || "text").toLowerCase();
        if (
          inputType === "hidden" ||
          inputType === "button" ||
          inputType === "submit" ||
          inputType === "reset" ||
          inputType === "image"
        ) {
          return;
        }
        if (inputType === "checkbox" || inputType === "radio") {
          const wrapLabel = el.closest("label");
          const wrapVisible = isVisible(el) || isVisible(wrapLabel);
          if (!wrapVisible) return;
          visitedControls.add(el);
          fields.push({
            type: inputType,
            label: getOptionLabel(el) || el.name,
            value: el.value,
            checked: getControlChecked(el),
            disabled: isControlDisabled(el),
          });
          return;
        }
        if (!isVisible(el)) return;
        if (el.closest(".el-pagination, .layui-laypage")) return;
        const layuiSelect =
          inputType === "password" ? null : el.closest(".layui-form-select");
        if (inScope(layuiSelect)) {
          visitedControls.add(el);
          const prev = layuiSelect.previousElementSibling;
          const pairedSelect =
            inScope(prev) && prev instanceof HTMLSelectElement ? prev : null;
          if (pairedSelect) visitedControls.add(pairedSelect);
          const isDisabled = Boolean(
            el.disabled ||
              el.classList.contains("layui-disabled") ||
              layuiSelect.classList.contains("layui-select-disabled") ||
              pairedSelect?.disabled,
          );
          const value = placeholder.test(normalize(el.value)) ? "" : el.value;
          const optsList: ExtractedOption[] = [];
          if (pairedSelect && pairedSelect.options.length > 0) {
            Array.from(pairedSelect.options).forEach((opt) => {
              const lbl = normalize(opt.label || opt.textContent);
              if (!lbl || placeholder.test(lbl)) {
                return;
              }
              optsList.push({
                label: lbl,
                checked:
                  Boolean(value) && (opt.selected || lbl === normalize(value)),
                disabled: opt.disabled,
              });
            });
          } else {
            layuiSelect.querySelectorAll("dl dd").forEach((dd) => {
              if (dd.classList.contains("layui-select-tips")) return;
              if (dd.getAttribute("lay-value") === "") return;
              const lbl = normalize(dd.textContent);
              if (!lbl || placeholder.test(lbl)) return;
              optsList.push({
                label: lbl,
                checked:
                  Boolean(value) &&
                  (dd.classList.contains("layui-this") ||
                    lbl === normalize(value)),
                disabled: dd.classList.contains("layui-disabled"),
              });
            });
          }
          fields.push({
            type: "select",
            label: findFieldLabel(el),
            value,
            selectedLabels: value ? [value] : [],
            options: optsList.length > 0 ? optsList : undefined,
            disabled: isDisabled || undefined,
            readonly: el.readOnly || undefined,
          });
          return;
        }
        visitedControls.add(el);
        const isInteractiveReadonly = Boolean(
          el.closest(".el-select, .ant-select, .el-date-editor, .ant-picker") ||
            el.hasAttribute("lay-key") ||
            /选择|日期|时间|select|choose|date|time/i.test(
              el.placeholder || "",
            ),
        );
        const isLocked = Boolean(
          el.disabled ||
            el.classList.contains("layui-disabled") ||
            el.closest(".is-disabled") ||
            (el.readOnly && !isInteractiveReadonly),
        );
        fields.push({
          type: inputType,
          label: findFieldLabel(el),
          value: inputValue(el),
          placeholder: el.placeholder || undefined,
          disabled: isLocked || undefined,
          readonly: el.readOnly || undefined,
        });
        return;
      }

      if (el instanceof HTMLTextAreaElement) {
        if (!isVisible(el)) return;
        visitedControls.add(el);
        const isLocked = Boolean(
          el.disabled ||
            el.readOnly ||
            el.classList.contains("layui-disabled") ||
            el.closest(".is-disabled"),
        );
        fields.push({
          type: "textarea",
          label: findFieldLabel(el),
          value: el.value,
          length: el.value.length,
          placeholder: el.placeholder || undefined,
          disabled: isLocked || undefined,
          readonly: el.readOnly || undefined,
        });
        return;
      }

      if (el instanceof HTMLSelectElement) {
        if (!isVisible(el)) return;
        visitedControls.add(el);
        if (
          el.nextElementSibling?.matches(".layui-form-select") &&
          isVisible(el.nextElementSibling)
        )
          return;
        const selectedOpts = selectedValues(el);
        const optsList: ExtractedOption[] = [];
        Array.from(el.options).forEach((opt) => {
          const lbl = normalize(opt.label || opt.textContent);
          if (!lbl || placeholder.test(lbl)) {
            return;
          }
          optsList.push({
            label: lbl,
            checked: opt.selected,
            disabled: opt.disabled,
          });
        });
        fields.push({
          type: "select",
          label: findFieldLabel(el),
          value: selectedOpts.map((o) => o.value).join(", "),
          selectedLabels: selectedOpts.map((o) =>
            normalize(o.label || o.textContent),
          ),
          options: optsList.length > 0 ? optsList : undefined,
          disabled: el.disabled || undefined,
        });
        return;
      }

      if (el instanceof HTMLElement && el.isContentEditable) {
        if (!isVisible(el)) return;
        visitedControls.add(el);
        const val = normalize(el.innerText);
        fields.push({
          type: "contenteditable",
          label: findFieldLabel(el),
          value: val,
          length: val.length,
        });
      }
    };
    within(controlSelector).forEach((el) => {
      const index = fields.length;
      readControl(el);
      const added = fields[index];
      if (added) {
        covered.add(el);
        if (el.closest("td")) tableFields.set(el, added);
      }
    });

    // Mark the source of each option label, not other occurrences of its text.
    for (const el of within(controlSelector)) {
      if (!covered.has(el) && !visitedControls.has(el)) continue;
      if (
        el instanceof HTMLInputElement ||
        el instanceof HTMLSelectElement ||
        el instanceof HTMLTextAreaElement
      ) {
        for (const label of el.labels ?? [])
          if (inScope(label)) covered.add(label);
      }
      if (el.matches(choices)) {
        const wrapper = el.closest("em,span,label");
        if (
          inScope(wrapper) &&
          wrapper.querySelectorAll(choices).length === 1 &&
          normalize(wrapper.textContent) === getOptionLabel(el)
        )
          covered.add(wrapper);
        if (
          el.nextSibling?.nodeType === Node.TEXT_NODE &&
          normalize(el.nextSibling.nodeValue) === getOptionLabel(el)
        )
          covered.add(el.nextSibling);
      }
    }

    // 5. Pair visible labels with adjacent readouts. Work from the rendered
    // selection, never from hidden inputs or the widget's list of options.
    const contentSelector =
      ".layui-input-block, .layui-input-inline, .el-form-item__content, .ivu-form-item-content, .ant-form-item-control-input-content";
    const widgetSelector =
      '.city-picker-span, .city-picker, .xm-select, xm-select, .xm-label, .select2-selection, .ant-select-selector, .el-select__wrapper, [role="combobox"], [aria-haspopup="listbox"], [data-toggle="city-picker"]';
    const readoutSelector =
      ".form-control-static, .field-value, .form-value, .readonly, [aria-readonly=true], output, dd, [data-value]";
    const labelSelector =
      LABEL_SEL +
      ', label, dt, .control-label, .form-label, .field-label, .label, [data-label], th[scope="row"]';
    const ignoreSelector =
      "script,style,template,noscript,input,select,textarea,button,.el-button,.layui-btn,[hidden],[inert],[aria-hidden=true],[role=listbox],[role=option],.city-picker-dropdown,.xm-body,.xm-option,.layui-form-select dl,.dropdown-menu,.el-select-dropdown,.layui-form-mid,.layui-word-aux,.help-block,.error-msg";
    const displayText = (el: Element): string => {
      const parts: string[] = [];
      const visit = (node: Node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const part = normalize(node.nodeValue);
          if (part) parts.push(part);
          return;
        }
        if (
          !(node instanceof HTMLElement) ||
          node.matches(ignoreSelector) ||
          (!isVisible(node) &&
            window.getComputedStyle(node).display !== "contents")
        )
          return;
        if (
          node.matches('a,[role="button"]') &&
          /^(?:选择|删除|移除|更改|清空|select|choose|remove|clear)/i.test(
            normalize(node.innerText),
          )
        )
          return;
        for (const child of node.childNodes) visit(child);
      };
      visit(el);
      return normalize(parts.join(" "));
    };
    const visibleMatch = (container: Element, selector: string) => {
      if (container.matches(selector) && isVisible(container)) return container;
      return Array.from(container.querySelectorAll(selector)).find(isVisible);
    };
    const seenReadouts = new WeakSet<Element>();
    const emitReadout = (labelEl: Element, content: Element) => {
      if (
        !inScope(content) ||
        !isVisible(content) ||
        isInsideNav(content) ||
        seenReadouts.has(content) ||
        content.closest(
          ".el-table,.layui-table-view,[role=listbox],.layui-form-select dl",
        )
      )
        return;
      const label = cleanLabel(
        (labelEl as HTMLElement).innerText ?? labelEl.textContent,
      );
      if (
        !label ||
        label.length > 100 ||
        content.contains(labelEl) ||
        labelEl.contains(content)
      )
        return;
      const widget = visibleMatch(content, widgetSelector);
      const selected = visibleMatch(
        content,
        ".city-picker-span .title, .xm-label-block, .xm-label, .select2-selection__rendered, .ant-select-selection-item, .el-select__selected-item",
      );
      const hasControl = visibleMatch(content, controlSelector);
      if (hasControl && !widget && !selected) {
        const tags = Array.from(
          content.querySelectorAll("div,span,li,p"),
        ).filter((node) => {
          if (
            !isVisible(node) ||
            node.closest(
              "input,textarea,select,button,.el-checkbox-group,.el-radio-group,.el-select,.layui-form-checkbox,.layui-form-radio",
            )
          )
            return false;
          const txt = normalize(node.innerText);
          return (
            node.matches(".el-tag,.ant-tag,.layui-badge") ||
            (txt.includes("/") && txt.length >= 4 && txt.length <= 160) ||
            (node.querySelector(".el-tag__close,.layui-icon-close") &&
              txt.length >= 2 &&
              txt.length <= 120)
          );
        });
        const values = Array.from(
          new Set(
            tags
              .map((n) =>
                normalize((n as HTMLElement).innerText)
                  .replace(/删除$/g, "")
                  .trim(),
              )
              .filter(Boolean),
          ),
        );
        if (values.length) {
          seenReadouts.add(content);
          covered.add(labelEl);
          for (const tag of tags) covered.add(tag);
          fields.push({
            type: "display-list",
            label,
            value: values.join(" | "),
          });
        }
        return;
      }
      const selectedItems = Array.from(
        content.querySelectorAll(
          ".xm-label-block,.ant-select-selection-item,.el-select__selected-item",
        ),
      )
        .filter(isVisible)
        .map(displayText)
        .filter(Boolean);
      const value = selectedItems.length
        ? selectedItems.join(" | ")
        : displayText(selected || widget || content);
      if (
        !value ||
        value.length > 300 ||
        value === label ||
        /^(请选择|please select|select|choose|--+)$/i.test(value)
      )
        return;
      const hasPicker =
        !!widget ||
        !!visibleMatch(
          content,
          'button, .el-button, .layui-btn, a, [role="button"], [onclick]',
        ) ||
        window.getComputedStyle(content).cursor === "pointer";
      const locked =
        !hasPicker ||
        isControlDisabled(content) ||
        !!(widget && isControlDisabled(widget)) ||
        !!content.closest(
          '[aria-readonly="true"], [aria-disabled="true"],.is-disabled,.layui-disabled',
        );
      const existing = fields.find(
        (f) =>
          f.label === label &&
          (f.value === value || f.selectedLabels?.includes(value)),
      );
      seenReadouts.add(content);
      covered.add(labelEl);
      covered.add(selected || widget || content);
      if (existing) return;
      if (widget || selected) {
        const empty = fields.find(
          (f) => f.label === label && f.type === "text" && !f.value,
        );
        if (empty) {
          empty.value = value;
          empty.type = "display";
          empty.disabled = locked || undefined;
          return;
        }
      }
      fields.push({
        type: "display",
        label,
        value,
        disabled: locked || undefined,
      });
    };
    within(labelSelector).forEach((label) => {
      if (
        groupLabels.has(label) ||
        !isVisible(label) ||
        isInsideNav(label) ||
        label.closest(
          ".el-table,.layui-table-view,[role=listbox],.el-checkbox,.el-radio,.ant-checkbox-wrapper,.ant-radio-wrapper",
        ) ||
        label.querySelector(controlSelector)
      )
        return;
      const row = label.closest(
        ".layui-inline,.layui-form-item,.el-form-item,.ivu-form-item,.ant-form-item,.form-group,.form-item,.field,.form-row",
      );
      let content = label.nextElementSibling;
      if (
        !content &&
        inScope(label.parentElement) &&
        label.parentElement !== row &&
        label.parentElement.children.length === 1 &&
        label.parentElement.matches(
          ".ant-form-item-label, .control-label, .label, .form-label,td,th,div:only-child",
        )
      )
        content = label.parentElement.nextElementSibling;
      while (inScope(content) && !isVisible(content))
        content = content.nextElementSibling;
      if (!content && inScope(row))
        content = row.querySelector(contentSelector);
      if (
        !inScope(content) ||
        (content.matches(labelSelector) && !content.matches("dd,output"))
      )
        return;
      if (
        !content.matches(
          "div,span,p,td,dd,output," +
            contentSelector +
            "," +
            widgetSelector +
            "," +
            readoutSelector,
        )
      )
        return;
      emitReadout(label, content);
    });
    // Some component libraries use a plain sibling instead of a label tag.
    within(`${widgetSelector},${readoutSelector},${contentSelector}`).forEach(
      (value) => {
        if (
          !isVisible(value) ||
          isInsideNav(value) ||
          seenReadouts.has(value) ||
          value.closest(".el-table,.layui-table-view, [role=listbox]")
        )
          return;
        let sibling = value.previousElementSibling;
        while (inScope(sibling) && !isVisible(sibling))
          sibling = sibling.previousElementSibling;
        if (
          !sibling &&
          inScope(value.parentElement) &&
          value.parentElement.childElementCount === 1
        )
          sibling = value.parentElement.previousElementSibling;
        if (
          !inScope(sibling) ||
          !isVisible(sibling) ||
          sibling.matches(controlSelector) ||
          sibling.querySelector(`${controlSelector},button,a`) ||
          sibling.matches(contentSelector) ||
          !sibling.matches("label,dt,th,td,span,p,div,strong,b")
        )
          return;
        emitReadout(sibling, value);
      },
    );

    // 6. Tables (Element-UI .el-table, Layui .layui-table-view, plain <table>)
    const tables: ExtractedTable[] = [];
    // Use the same cell reader for native and component tables. Form input
    // values are not part of innerText and must pass the form visibility rules.
    const readCell = (cell: Element): string => {
      if (!isVisible(cell)) return "";
      const controls = Array.from(
        cell.querySelectorAll("input, textarea, select"),
      ).filter(isVisible);
      const values: string[] = [];
      for (const input of controls) {
        if (input instanceof HTMLInputElement) {
          if (
            ["button", "image", "reset", "submit", "hidden"].includes(
              input.type,
            )
          )
            continue;
          if (input.type === "checkbox" || input.type === "radio") {
            const mark = input.indeterminate
              ? "[-]"
              : input.checked
                ? "[x]"
                : "[ ]";
            values.push(`${mark} ${getOptionLabel(input)}`.trim());
          } else
            values.push(
              input.closest(".layui-form-select") &&
                placeholder.test(normalize(input.value))
                ? "（空）"
                : inputValue(input),
            );
        } else if (input instanceof HTMLTextAreaElement)
          values.push(input.value);
        else if (input instanceof HTMLSelectElement)
          values.push(
            selectedValues(input)
              .map((opt) => opt.label)
              .join(", ") || "（空）",
          );
      }
      return values.length ? values.join(" ") : normalize(cell.innerText);
    };
    const readTable = (
      type: ExtractedTable["type"],
      headerRows: Element[],
      bodyRows: Element[],
      emptyEl?: Element | null,
    ) => {
      const excluded = new Set<number>();
      const omit = (cell: Element) =>
        type === "el-table"
          ? cell.matches(".gutter, .el-table-column--selection")
          : type === "layui-table" &&
            (cell.matches(".layui-hide, [data-field='LAY_CHECKED']") ||
              Boolean(
                cell.querySelector(
                  ".layui-form-checkbox, input[type='checkbox']",
                ),
              ));
      // Keep the element identity to collapse the same spanning header only
      // once, without dropping equally named headings in different columns.
      const expand = (rows: Element[]) => {
        const grid: HTMLTableCellElement[][] = rows.map(() => []);
        rows.forEach((row, y) => {
          let x = 0;
          for (const cell of Array.from((row as HTMLTableRowElement).cells)) {
            while (grid[y]![x]) x++;
            const end = Math.min(
              rows.length,
              y + (cell.rowSpan || rows.length),
            );
            const skip = omit(cell);
            for (let col = x; col < x + cell.colSpan; col++) {
              if (skip) excluded.add(col);
              for (let yy = y; yy < end; yy++) grid[yy]![col] = cell;
            }
            x += cell.colSpan;
          }
        });
        return grid;
      };
      const head = expand(headerRows.filter(isVisible));
      const data = expand(bodyRows.filter(isVisible));
      const width = [...head, ...data].reduce(
        (width, row) => Math.max(width, row.length),
        0,
      );
      const cols = Array.from({ length: width }, (_, i) => i).filter(
        (i) => !excluded.has(i),
      );
      const headers = cols.map((i) => {
        const labels: string[] = [];
        let last: Element | undefined;
        for (const row of head) {
          const cell = row[i];
          if (!cell || cell === last) continue;
          last = cell;
          const label = isVisible(cell) ? normalize(cell.innerText) : "";
          if (label) labels.push(label);
        }
        return labels.join(" / ");
      });
      const rows = data
        .map((row) =>
          cols.map((i, column) => {
            const cell = row[i];
            if (!cell || cell === row[i - 1]) return "";
            const header = headers[column];
            if (type === "table" && header && cell.colSpan === 1) {
              const controls = Array.from(
                cell.querySelectorAll(controlSelector),
              ).filter((el) => tableFields.has(el));
              const control = controls[0];
              if (
                controls.length === 1 &&
                control &&
                !control.matches("[aria-label],[aria-labelledby]") &&
                !control.closest("label") &&
                !(control as HTMLInputElement).labels?.length
              )
                tableFields.get(control)!.label = header;
            }
            return readCell(cell);
          }),
        )
        .filter((cells) => cells.some(Boolean));
      const placeholder =
        data.length === 1 &&
        rows.length === 1 &&
        data[0]?.[0]?.colSpan === width &&
        /^(?:暂无(?:相关)?(?:内容|数据|记录)|无数据|no (?:records|data|results)(?: available| found)?)\s*[。.]?$/i.test(
          rows[0]?.[0] ?? "",
        )
          ? rows[0]?.[0]
          : undefined;
      if (placeholder) rows.length = 0;
      const emptyText =
        placeholder ??
        (!rows.length && emptyEl && isVisible(emptyEl)
          ? normalize(emptyEl.innerText) || "无数据"
          : undefined);
      if (type !== "table" || headers.length || rows.length)
        tables.push({
          type,
          headers,
          rows,
          ...(emptyText ? { emptyText } : {}),
        });
    };

    within(".el-table, .layui-table-view").forEach((tbl) => {
      if (!isVisible(tbl) || isInsideNav(tbl)) return;
      const el = tbl.matches(".el-table");
      const componentRows = (selector: string, tag: string) =>
        Array.from(tbl.querySelectorAll(`${selector} ${tag} > tr`)).filter(
          (tr) =>
            !tr.closest(
              ".layui-table-fixed,.el-table__fixed,.el-table__fixed-right",
            ) &&
            tr.closest(".el-table,.layui-table-view") === tbl &&
            !tr
              .closest("table")
              ?.parentElement?.closest("td,th")
              ?.closest(selector),
        );
      readTable(
        el ? "el-table" : "layui-table",
        componentRows(
          el ? ".el-table__header-wrapper" : ".layui-table-header",
          "thead",
        ),
        componentRows(
          el ? ".el-table__body-wrapper" : ".layui-table-body",
          "tbody",
        ),
        tbl.querySelector(el ? ".el-table__empty-text" : ".layui-none"),
      );
    });
    within("table").forEach((tbl) => {
      if (!isVisible(tbl) || isInsideNav(tbl)) return;
      if (inScope(tbl.closest(".el-table, .layui-table-view"))) return;
      const head = Array.from(tbl.querySelectorAll(":scope > thead > tr"));
      const body = Array.from(
        tbl.querySelectorAll(":scope > tbody > tr, :scope > tr"),
      );
      if (!head.length) {
        while (
          body[0]?.querySelector(":scope > th") &&
          !body[0]?.querySelector(":scope > td")
        )
          head.push(body.shift()!);
      }
      readTable("table", head, body);
    });

    // Some form builders use a common heading for several questions.
    // A visible choice instruction right before one unique option sequence
    // is a more specific title. Never use it to infer the checked state.
    let rendered: string | undefined;
    for (const [field, { first }] of groupAnchors) {
      const names = field.options?.map((o) => normalize(o.label));
      if (!names || names.length < 2 || names.some((n) => !n)) continue;
      // Preserve line boundaries while matching option sequences.
      rendered ??= (root.innerText || "")
        .replace(/[\uE000-\uF8FF]/g, "")
        .replace(/[^\S\n]+/g, " ")
        .replace(/\s*\n\s*/g, "\n");
      const sequence = names.join(" ");
      const flat = rendered.replace(/\s/g, " ");
      const index = flat.indexOf(sequence);
      if (index < 1 || flat.lastIndexOf(sequence) !== index) continue;
      const preceding = rendered.slice(0, index).trimEnd();
      const caption =
        preceding.match(
          /(?:^|\s)([^\s()（）]{1,140}\s*[(（]\s*(?:单选|多选|单项选择|多项选择)\s*[)）])\s*[:：]?$/,
        ) ??
        preceding.match(
          /(?:^|[\n.!?。！？;；:：,，])\s*([^\n()（）.!?。！？;；:：,，]{1,140}[(（]\s*(?:single choice|multiple choice|单选|多选)\s*[)）])\s*[:：]?$/i,
        );
      if (!caption?.[1]) continue;
      const name = cleanLabel(caption[1]);
      if (!name) continue;
      if (
        !field.label.toLowerCase().includes(name.toLowerCase()) &&
        !(
          field.label.length > name.length &&
          /[(（](?:single choice|multiple choice|单选|多选)[)）]/i.test(
            field.label,
          )
        )
      )
        field.label = name;

      // Only consume the exact caption immediately preceding these options.
      // The same text elsewhere can be a separate instruction or a status.
      if (field.label !== name) continue;
      const walker = document.createTreeWalker(
        root,
        window.NodeFilter.SHOW_TEXT,
      );
      walker.currentNode = first;
      const key = name.replace(/\s+/g, "");
      const nodes: Node[] = [];
      let text = "";
      for (
        let node = walker.previousNode();
        node;
        node = walker.previousNode()
      ) {
        if (!normalize(node.nodeValue)) continue;
        const parent = node.parentElement;
        if (
          !parent ||
          !isVisible(parent) ||
          inChrome(parent) ||
          parent.closest("script,style,button,textarea,select")
        )
          break;
        text = cleanLabel(node.nodeValue).replace(/\s+/g, "") + text;
        if (!key.endsWith(text)) break;
        nodes.push(node);
        if (text === key) {
          for (const part of nodes) covered.add(part);
          break;
        }
      }
    }
    for (const [field, { original, marks }] of groupAnchors) {
      if (original === field.label) for (const node of marks) covered.add(node);
    }
    const blocks: string[] = [];
    let raw =
      options.includeRawText && isVisible(root)
        ? normalize(root.innerText)
        : "";
    let pending = "";
    const flush = () => {
      const line = normalize(pending);
      pending = "";
      if (line) blocks.push(line);
    };
    const collectFrame = (frame: Element) => {
      if (!isVisible(frame) || inChrome(frame)) return;
      let child: Document | null;
      try {
        child = (frame as HTMLIFrameElement).contentDocument;
        if (!child?.body || visited.has(child)) return;
      } catch {
        return;
      }
      flush();
      const nested = readDocument(child, {
        rootSelector: "",
        includeRawText: options.includeRawText,
      });
      for (const f of nested.fields ?? []) fields.push(f);
      for (const table of nested.tables ?? []) tables.push(table);
      for (const heading of nested.headings ?? []) headings.push(heading);
      for (const line of nested.contentBlocks ?? []) blocks.push(line);
      if (nested.rawText) raw = normalize(`${raw} ${nested.rawText}`);
    };

    const disabledSelector =
      ':disabled,[disabled],[aria-disabled="true"],.disabled,.is-disabled,.layui-disabled,.layui-btn-disabled';
    const buttonSelector =
      "button,[role=button],.layui-btn,.layui-layer-btn a,.el-button,.btn,.ant-btn,.ivu-btn,input[type=button],input[type=submit],input[type=reset],input[type=image]";
    const actionSelector =
      buttonSelector +
      ',a[download],a[onclick],a[href^="javascript:" i],a[href="#"],a[href=""],span[onclick]';
    const ignored =
      "script,style,noscript,template,textarea,select,svg,[role=menu],[role=toolbar],[role=listbox],[role=option],.city-picker-dropdown,.xm-body,.xm-option,.layui-form-select dl,.dropdown-menu,.el-select-dropdown";
    const collect = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE) {
        if (!covered.has(node)) pending += node.nodeValue || "";
        return;
      }
      if (
        !(node instanceof HTMLElement) ||
        inChrome(node) ||
        node.matches(ignored)
      )
        return;
      if (node.matches("br,hr")) {
        flush();
        return;
      }
      // A zero-sized wrapper can still contain visible positioned children.
      const style = window.getComputedStyle(node);
      if (
        (node === root &&
          !isVisible(root) &&
          style.display !== "contents" &&
          root !== document.body) ||
        node.matches("[hidden],[inert]") ||
        style.display === "none" ||
        style.visibility === "hidden" ||
        transparent(node, style)
      )
        return;
      if (node.matches("iframe")) {
        collectFrame(node);
        return;
      }
      if (node.matches("table,.el-table,.layui-table-view")) {
        flush();
        for (const frame of node.querySelectorAll("iframe"))
          collectFrame(frame);
        return;
      }
      if (node.matches(actionSelector)) {
        // Keep a reference embedded in a sentence, even when the site
        // implements the link with an event handler.
        const inlineLink =
          !node.matches(buttonSelector) &&
          pending.trim() &&
          node.nextSibling?.nodeType === Node.TEXT_NODE &&
          node.nextSibling.textContent?.trim();
        if (inlineLink) {
          pending += node.innerText;
        } else if (node.closest(disabledSelector)) {
          const label = normalize(
            node instanceof HTMLInputElement ? node.value : node.innerText,
          );
          if (label) pending += ` ${label} `;
        }
        return;
      }
      if (node.matches("input")) return;
      if (covered.has(node)) {
        for (const extra of node.querySelectorAll(
          `${actionSelector},iframe,.help-block,.error-msg,.layui-word-aux,.layui-form-mid`,
        )) {
          if (!extra.parentElement?.closest(actionSelector)) collect(extra);
        }
        return;
      }
      const heading = node.matches("h1,h2,h3,h4,h5,h6");
      const separate =
        heading ||
        node.matches(
          "article,section,div,blockquote,p,li,dt,dd,pre,main,figure,figcaption,summary,legend,ul,ol",
        );
      if (separate) flush();
      if (heading) {
        const value = normalize(node.innerText);
        if (value) headings.push(value);
      }
      if (
        node.matches("span,strong,em,small,b,i") &&
        pending.trim() &&
        !/\s$/.test(pending)
      )
        pending += " ";
      for (const child of node.childNodes) collect(child);
      if (separate) flush();
    };
    collect(root);
    flush();
    const result: ExtractedPageResult = {
      success: true,
      mode: "single",
      title: document.title || "",
      url: document.URL,
      headings,
      statusMessages,
      ...(blocks.length ? { contentBlocks: blocks } : {}),
      fields,
      tables,
    };

    if (options.includeRawText) {
      const body = raw;
      result.rawText =
        body.length <= 8000
          ? body
          : `${body.slice(0, 7999).replace(/[\uD800-\uDBFF]$/, "")}…`;
    }

    return result;
  };
  return readDocument(document, options);
}
