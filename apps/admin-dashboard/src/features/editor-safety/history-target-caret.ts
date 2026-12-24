interface Point {
  path: number[];
  offset: number;
  textOffset: number;
}

export type HistorySelection = {
  scrollTop: number;
  scrollLeft: number;
} & (
  | { kind: "plain"; start: number; end: number; direction: "forward" | "backward" | "none" }
  | { kind: "rich"; anchor: Point; focus: Point }
);

function plain(field: HTMLElement) {
  return field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement;
}

function textOffset(root: HTMLElement, node: Node, offset: number) {
  const prefix = root.ownerDocument.createRange();
  prefix.selectNodeContents(root);
  prefix.setEnd(node, offset);
  return prefix.toString().length;
}

// Remember child positions as well as text offsets. Adjacent paragraphs can
// share a text offset, and editing inline marks can split or merge text nodes.
function point(root: HTMLElement, node: Node, offset: number): Point {
  const path: number[] = [];
  for (let cursor = node; cursor !== root && cursor.parentNode; cursor = cursor.parentNode) {
    path.unshift(Array.prototype.indexOf.call(cursor.parentNode.childNodes, cursor));
  }
  return { path, offset, textOffset: textOffset(root, node, offset) };
}

export function captureHistorySelection(field: HTMLElement): HistorySelection | undefined {
  if (plain(field)) {
    if (field.type === "password") return;
    const { selectionStart, selectionEnd, selectionDirection, scrollTop, scrollLeft } = field;
    if (selectionStart === null || selectionEnd === null) return;
    return {
      kind: "plain",
      start: selectionStart,
      end: selectionEnd,
      direction: selectionDirection ?? "none",
      scrollTop,
      scrollLeft
    };
  }
  if (!field.isContentEditable) return;
  const selection = field.ownerDocument.getSelection();
  if (
    !selection?.anchorNode ||
    !selection.focusNode ||
    !field.contains(selection.anchorNode) ||
    !field.contains(selection.focusNode)
  )
    return;
  const anchor = point(field, selection.anchorNode, selection.anchorOffset);
  return {
    kind: "rich",
    anchor,
    focus: selection.isCollapsed
      ? anchor
      : point(field, selection.focusNode, selection.focusOffset),
    scrollTop: field.scrollTop,
    scrollLeft: field.scrollLeft
  };
}

function resolvePoint(root: HTMLElement, saved: Point): [Node, number] {
  let node: Node | undefined = root;
  for (const index of saved.path) node = node?.childNodes[index];
  if (node) {
    const length = node instanceof Text ? node.length : node.childNodes.length;
    if (saved.offset <= length && textOffset(root, node, saved.offset) === saved.textOffset) {
      return [node, saved.offset];
    }
  }
  const walker = root.ownerDocument.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let offset = saved.textOffset;
  for (let text = walker.nextNode(); text; text = walker.nextNode()) {
    const length = (text as Text).length;
    if (offset <= length) return [text, offset];
    offset -= length;
  }
  return [root, root.childNodes.length];
}

export function restoreHistorySelection(field: HTMLElement, saved?: HistorySelection) {
  if (!saved) return;
  if (saved.kind === "plain" && plain(field) && field.selectionStart !== null) {
    field.setSelectionRange(saved.start, saved.end, saved.direction);
  } else if (saved.kind === "rich" && field.isContentEditable) {
    const anchor = resolvePoint(field, saved.anchor);
    const focus = saved.focus === saved.anchor ? anchor : resolvePoint(field, saved.focus);
    field.ownerDocument.getSelection()?.setBaseAndExtent(...anchor, ...focus);
  } else return;
  field.scrollTop = saved.scrollTop;
  field.scrollLeft = saved.scrollLeft;
}
