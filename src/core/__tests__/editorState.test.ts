import { describe, expect, it } from '@jest/globals';

import {
  MAX_HISTORY,
  canUndo,
  createEditorState,
  editorReducer,
  type EditorAction,
  type EditorState,
} from '../editorState';

// Girdiyi dondurur: reducer değiştirmeye kalkarsa katı modda hata fırlatır.
function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const key of Object.keys(value as object)) {
      deepFreeze((value as Record<string, unknown>)[key]);
    }
  }
  return value;
}

const rect = { x: 10, y: 20, width: 30, height: 40 };

function run(state: EditorState, ...actions: EditorAction[]): EditorState {
  return actions.reduce(editorReducer, state);
}

describe('createEditorState', () => {
  it('varsayılan olarak kutusuz, filigransız ve geçmişsiz başlar', () => {
    const state = createEditorState();
    expect(state.present.boxes).toEqual([]);
    expect(state.present.watermark).toEqual({ kind: 'none' });
    expect(state.past).toEqual([]);
    expect(canUndo(state)).toBe(false);
  });

  it('verilen filigranla başlar', () => {
    const state = createEditorState({ kind: 'preset', preset: 'real-estate' });
    expect(state.present.watermark).toEqual({ kind: 'preset', preset: 'real-estate' });
  });
});

describe('addBox', () => {
  it('kutuyu ekler ve önceki durumu geçmişe yazar', () => {
    const state = run(createEditorState(), { type: 'addBox', id: 'a', rect });
    expect(state.present.boxes).toEqual([{ id: 'a', rect }]);
    expect(state.past).toHaveLength(1);
    expect(state.past[0].boxes).toEqual([]);
    expect(canUndo(state)).toBe(true);
  });

  it('kutuları ekleme sırasıyla tutar', () => {
    const state = run(
      createEditorState(),
      { type: 'addBox', id: 'a', rect },
      { type: 'addBox', id: 'b', rect: { ...rect, x: 99 } },
    );
    expect(state.present.boxes.map((b) => b.id)).toEqual(['a', 'b']);
  });

  it('sıfır genişlikli kutuyu yok sayar', () => {
    const state = createEditorState();
    expect(editorReducer(state, { type: 'addBox', id: 'a', rect: { ...rect, width: 0 } })).toBe(state);
  });

  it('negatif yükseklikli kutuyu yok sayar', () => {
    const state = createEditorState();
    expect(editorReducer(state, { type: 'addBox', id: 'a', rect: { ...rect, height: -5 } })).toBe(state);
  });

  it('NaN ve sonsuz değerli kutuyu yok sayar', () => {
    const state = createEditorState();
    expect(editorReducer(state, { type: 'addBox', id: 'a', rect: { ...rect, width: NaN } })).toBe(state);
    expect(editorReducer(state, { type: 'addBox', id: 'a', rect: { ...rect, x: NaN } })).toBe(state);
    expect(editorReducer(state, { type: 'addBox', id: 'a', rect: { ...rect, y: Infinity } })).toBe(state);
    expect(editorReducer(state, { type: 'addBox', id: 'a', rect: { ...rect, height: Infinity } })).toBe(state);
  });

  it('geçersiz kutu geçmişe giriş eklemez', () => {
    const state = run(
      createEditorState(),
      { type: 'addBox', id: 'a', rect },
      { type: 'addBox', id: 'b', rect: { ...rect, width: 0 } },
    );
    expect(state.past).toHaveLength(1);
    expect(state.present.boxes).toHaveLength(1);
  });
});

describe('removeBox', () => {
  it('var olan kutuyu siler ve önceki durumu geçmişe yazar', () => {
    const state = run(
      createEditorState(),
      { type: 'addBox', id: 'a', rect },
      { type: 'addBox', id: 'b', rect: { ...rect, x: 50 } },
      { type: 'removeBox', id: 'a' },
    );
    expect(state.present.boxes.map((b) => b.id)).toEqual(['b']);
    expect(state.past).toHaveLength(3);
  });

  it('bulunmayan kimlikte aynı durumu döndürür', () => {
    const state = run(createEditorState(), { type: 'addBox', id: 'a', rect });
    expect(editorReducer(state, { type: 'removeBox', id: 'yok' })).toBe(state);
  });

  it('removeBox sonrası undo silinen kutuyu geri getirir', () => {
    const state = run(
      createEditorState(),
      { type: 'addBox', id: 'a', rect },
      { type: 'removeBox', id: 'a' },
      { type: 'undo' },
    );
    expect(state.present.boxes.map((b) => b.id)).toEqual(['a']);
  });
});

describe('setWatermark', () => {
  it('filigranı değiştirir ama kutu geçmişini kirletmez', () => {
    const state = run(createEditorState(), {
      type: 'setWatermark',
      watermark: { kind: 'preset', preset: 'real-estate' },
    });
    expect(state.present.watermark).toEqual({ kind: 'preset', preset: 'real-estate' });
    expect(state.past).toHaveLength(0);
    expect(canUndo(state)).toBe(false);
  });

  it('aynı filigran (none) aynı nesneyi döndürür', () => {
    const state = createEditorState();
    expect(editorReducer(state, { type: 'setWatermark', watermark: { kind: 'none' } })).toBe(state);
  });

  it('aynı hazır filigran aynı nesneyi döndürür, farklısı günceller', () => {
    const state = createEditorState({ kind: 'preset', preset: 'real-estate' });
    expect(
      editorReducer(state, { type: 'setWatermark', watermark: { kind: 'preset', preset: 'real-estate' } })
    ).toBe(state);
    const changed = editorReducer(state, {
      type: 'setWatermark',
      watermark: { kind: 'preset', preset: 'car-rental' },
    });
    expect(changed).not.toBe(state);
    expect(changed.present.watermark).toEqual({ kind: 'preset', preset: 'car-rental' });
    expect(changed.past).toHaveLength(0);
  });

  it('aynı özel metin aynı nesneyi döndürür, farklısı günceller', () => {
    const state = createEditorState({ kind: 'custom', text: 'Ali' });
    expect(editorReducer(state, { type: 'setWatermark', watermark: { kind: 'custom', text: 'Ali' } })).toBe(state);
    const changed = editorReducer(state, { type: 'setWatermark', watermark: { kind: 'custom', text: 'Veli' } });
    expect(changed.present.watermark).toEqual({ kind: 'custom', text: 'Veli' });
    expect(changed.past).toHaveLength(0);
  });
});

describe('undo', () => {
  it('addBox sonrası önceki kutuları geri getirir', () => {
    const state = run(
      createEditorState(),
      { type: 'addBox', id: 'a', rect },
      { type: 'addBox', id: 'b', rect },
      { type: 'undo' },
    );
    expect(state.present.boxes.map((b) => b.id)).toEqual(['a']);
    expect(state.past).toHaveLength(1);
  });

  it('undo mevcut filigranı korur, yalnızca kutuyu geri alır', () => {
    const state = run(
      createEditorState(),
      { type: 'addBox', id: 'a', rect },
      { type: 'setWatermark', watermark: { kind: 'preset', preset: 'verification' } },
      { type: 'addBox', id: 'b', rect },
      { type: 'undo' },
    );
    expect(state.present.boxes.map((b) => b.id)).toEqual(['a']);
    expect(state.present.watermark).toEqual({ kind: 'preset', preset: 'verification' });
    const empty = run(state, { type: 'undo' });
    expect(empty.present.boxes).toEqual([]);
    expect(empty.present.watermark).toEqual({ kind: 'preset', preset: 'verification' });
    expect(canUndo(empty)).toBe(false);
  });

  it('geçmiş boşken aynı nesneyi döndürür', () => {
    const state = createEditorState();
    expect(editorReducer(state, { type: 'undo' })).toBe(state);
  });
});

describe('geçmiş sınırı', () => {
  it('MAX_HISTORY 50dir', () => {
    expect(MAX_HISTORY).toBe(50);
  });

  it('sınır aşılınca en eski girişi atar', () => {
    let state = createEditorState();
    for (let i = 0; i < MAX_HISTORY + 5; i += 1) {
      state = editorReducer(state, { type: 'addBox', id: `b${i}`, rect });
    }
    expect(state.past).toHaveLength(MAX_HISTORY);
    expect(state.present.boxes).toHaveLength(MAX_HISTORY + 5);
    // En eski kalan giriş: ilk 5 ekleme atıldı, geçmişin başı 5 kutulu durumdur.
    expect(state.past[0].boxes).toHaveLength(5);
    expect(state.past[MAX_HISTORY - 1].boxes).toHaveLength(MAX_HISTORY + 4);
  });

  it('tüm geçmiş geri alınınca en eski durum 5 kutuyla kalır', () => {
    let state = createEditorState();
    for (let i = 0; i < MAX_HISTORY + 5; i += 1) {
      state = editorReducer(state, { type: 'addBox', id: `b${i}`, rect });
    }
    while (canUndo(state)) state = editorReducer(state, { type: 'undo' });
    expect(state.present.boxes).toHaveLength(5);
  });
});

describe('reset', () => {
  it('her şeyi ve geçmişi temizler', () => {
    const state = run(
      createEditorState(),
      { type: 'addBox', id: 'a', rect },
      { type: 'setWatermark', watermark: { kind: 'preset', preset: 'real-estate' } },
      { type: 'reset' },
    );
    expect(state).toEqual(createEditorState());
    expect(canUndo(state)).toBe(false);
  });
});

describe('değişmezlik', () => {
  it('dondurulmuş girdiyi değiştirmeden çalışır', () => {
    const start = deepFreeze(run(createEditorState(), { type: 'addBox', id: 'a', rect }));
    const rectInput = deepFreeze({ ...rect, x: 1 });
    const watermarkInput = deepFreeze<{ kind: 'custom'; text: string }>({ kind: 'custom', text: 'Z' });

    const afterBox = editorReducer(start, { type: 'addBox', id: 'b', rect: rectInput });
    const afterWatermark = editorReducer(afterBox, { type: 'setWatermark', watermark: watermarkInput });
    const afterUndo = editorReducer(afterWatermark, { type: 'undo' });
    const afterReset = editorReducer(afterUndo, { type: 'reset' });

    expect(start.present.boxes).toHaveLength(1);
    expect(start.past).toHaveLength(1);
    expect(afterBox.present.boxes).toHaveLength(2);
    expect(afterWatermark.present.watermark).toEqual({ kind: 'custom', text: 'Z' });
    expect(afterUndo.present.boxes).toHaveLength(1);
    expect(afterUndo.present.watermark).toEqual({ kind: 'custom', text: 'Z' });
    expect(afterReset.past).toEqual([]);
    expect(afterBox.present.boxes).not.toBe(start.present.boxes);
  });

  it('girdideki dikdörtgen ve filigran nesnelerini paylaşmaz', () => {
    const mutableRect = { ...rect };
    const state = editorReducer(createEditorState(), { type: 'addBox', id: 'a', rect: mutableRect });
    mutableRect.x = 999;
    expect(state.present.boxes[0].rect.x).toBe(rect.x);
  });
});
