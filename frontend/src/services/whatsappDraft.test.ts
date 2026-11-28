import { describe, expect, it } from "vitest";
import type { ProductionItem } from "./types";
import {
  applyEdit,
  buildTemplateText,
  createDraft,
  draftForSelection,
  draftPayload,
  isDraftSendable,
  resetToTemplate,
} from "./whatsappDraft";

function makeItem(overrides: Partial<ProductionItem> = {}): ProductionItem {
  return {
    id: 1,
    model_name: "Modern Gardırop",
    quantity: 120,
    second_quality_count: 8,
    defect_rate: 6.67,
    status: "yapilacak",
    created_date: "2026-11-28T10:00:00Z",
    completed_date: null,
    created_by_user_id: 2,
    created_by_name: "ayse",
    updated_by_user_id: null,
    updated_by_name: null,
    updated_date: null,
    ...overrides,
  };
}

const ctx = { senderName: "yonetici", now: new Date("2026-11-28T12:00:00Z") };

describe("buildTemplateText", () => {
  it("kayit yoksa bos metin dondurur", () => {
    expect(buildTemplateText(null, ctx)).toBe("");
  });

  it("model, adet ve 2. kalite bilgisini icerir", () => {
    const text = buildTemplateText(makeItem(), ctx);
    expect(text).toContain("Modern Gardırop");
    expect(text).toContain("120");
    expect(text).toContain("8");
  });
});

describe("createDraft", () => {
  it("sablon metnini temiz (dirty degil) taslak olarak olusturur", () => {
    const draft = createDraft(makeItem(), ctx);
    expect(draft.isDirty).toBe(false);
    expect(draft.text).toContain("Modern Gardırop");
  });
});

describe("draftForSelection — kullanici duzenlemesini koruma", () => {
  it("temiz taslakta yeni secim sablonu yeniden uretir", () => {
    const clean = createDraft(makeItem({ id: 1, model_name: "A Model" }), ctx);
    const next = draftForSelection(clean, makeItem({ id: 2, model_name: "B Model" }), ctx);
    expect(next.isDirty).toBe(false);
    expect(next.text).toContain("B Model");
    expect(next.text).not.toContain("A Model");
  });

  it("KIRLI taslakta yeni secim kullanici metnini KORUR", () => {
    const dirty = applyEdit(createDraft(makeItem({ id: 1, model_name: "A Model" }), ctx), "Benim ozel mesajim");
    const next = draftForSelection(dirty, makeItem({ id: 2, model_name: "B Model" }), ctx);
    expect(next.text).toBe("Benim ozel mesajim");
    expect(next.isDirty).toBe(true);
    expect(next).toBe(dirty); // ayni nesne donmeli
  });
});

describe("applyEdit", () => {
  it("metni yazar ve dirty isaretler", () => {
    const draft = applyEdit(createDraft(makeItem(), ctx), "yeni metin");
    expect(draft.text).toBe("yeni metin");
    expect(draft.isDirty).toBe(true);
  });
});

describe("resetToTemplate", () => {
  it("kullanici duzenlemesini atip sablona doner", () => {
    const dirty = applyEdit(createDraft(makeItem(), ctx), "elle yazdim");
    const reset = resetToTemplate(makeItem(), ctx);
    expect(dirty.isDirty).toBe(true);
    expect(reset.isDirty).toBe(false);
    expect(reset.text).toContain("Modern Gardırop");
    expect(reset.text).not.toBe("elle yazdim");
  });
});

describe("isDraftSendable — bos mesaj kontrolu", () => {
  it("bos metin gonderilemez", () => {
    expect(isDraftSendable({ text: "", isDirty: false })).toBe(false);
  });

  it("sadece bosluk gonderilemez", () => {
    expect(isDraftSendable({ text: "   \n\t ", isDirty: true })).toBe(false);
  });

  it("dolu metin gonderilebilir", () => {
    expect(isDraftSendable({ text: "merhaba", isDirty: true })).toBe(true);
  });
});

describe("draftPayload", () => {
  it("bas/son bosluklari temizler", () => {
    expect(draftPayload({ text: "  merhaba  \n", isDirty: true })).toBe("merhaba");
  });

  it("duzenlenmis metni aynen korur (ic satirlar)", () => {
    const text = "Satir 1\nSatir 2";
    expect(draftPayload({ text, isDirty: true })).toBe(text);
  });
});
