import type { PixelRect, RedactionBox, Watermark } from '../types/document';

/** Düzenleme ekranının geri alınabilir anlık görüntüsü. */
export interface EditorSnapshot {
  boxes: RedactionBox[];
  watermark: Watermark;
}

export interface EditorState {
  present: EditorSnapshot;
  /** En eski önce; son eleman en son geri alınacak durumdur. */
  past: EditorSnapshot[];
}

export type EditorAction =
  | { type: 'addBox'; id: string; rect: PixelRect }
  | { type: 'removeBox'; id: string }
  | { type: 'setWatermark'; watermark: Watermark }
  | { type: 'undo' }
  | { type: 'reset' };

/** Geçmişte tutulacak en fazla adım sayısı. */
export const MAX_HISTORY = 50;

export function createEditorState(watermark: Watermark = { kind: 'none' }): EditorState {
  return { present: { boxes: [], watermark }, past: [] };
}

export function canUndo(state: EditorState): boolean {
  return state.past.length > 0;
}

function isValidRect(rect: PixelRect): boolean {
  return (
    Number.isFinite(rect.x) &&
    Number.isFinite(rect.y) &&
    Number.isFinite(rect.width) &&
    Number.isFinite(rect.height) &&
    rect.width > 0 &&
    rect.height > 0
  );
}

function watermarksEqual(a: Watermark, b: Watermark): boolean {
  if (a.kind !== b.kind) return false;
  if (a.kind === 'preset' && b.kind === 'preset') return a.preset === b.preset;
  if (a.kind === 'custom' && b.kind === 'custom') return a.text === b.text;
  return true;
}

// Önceki durumu geçmişe ekler; sınır aşılırsa en eskiyi atar.
function pushHistory(past: EditorSnapshot[], previous: EditorSnapshot): EditorSnapshot[] {
  const next = [...past, previous];
  return next.length > MAX_HISTORY ? next.slice(next.length - MAX_HISTORY) : next;
}

export function editorReducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case 'addBox': {
      if (!isValidRect(action.rect)) return state;
      const box: RedactionBox = { id: action.id, rect: { ...action.rect } };
      return {
        present: { ...state.present, boxes: [...state.present.boxes, box] },
        past: pushHistory(state.past, state.present),
      };
    }
    case 'removeBox': {
      const nextBoxes = state.present.boxes.filter((b) => b.id !== action.id);
      if (nextBoxes.length === state.present.boxes.length) return state;
      return {
        present: { ...state.present, boxes: nextBoxes },
        past: pushHistory(state.past, state.present),
      };
    }
    case 'setWatermark': {
      if (watermarksEqual(state.present.watermark, action.watermark)) return state;
      // Filigran tek tıkla değişir; kutu geçmişini kirletmez.
      return {
        ...state,
        present: { ...state.present, watermark: { ...action.watermark } },
      };
    }
    case 'undo': {
      if (state.past.length === 0) return state;
      const previous = state.past[state.past.length - 1];
      return {
        present: { boxes: previous.boxes, watermark: state.present.watermark },
        past: state.past.slice(0, -1),
      };
    }
    case 'reset':
      return createEditorState();
    default:
      return state;
  }
}
