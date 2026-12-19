import { describe, expect, it } from "vitest";
import { cloneWorkshops } from "@/features/workshop/domain/catalog";
import { createBrowserWorkshopStore, STORAGE_KEY } from "./browser-workshop-store";

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    removeItem: (key: string) => void data.delete(key),
  };
}

describe("browser workshop store", () => {
  it("round-trips saved workshops", () => {
    const storage = memoryStorage();
    const store = createBrowserWorkshopStore(storage);
    const workshops = cloneWorkshops();
    store.save(workshops);
    expect(store.load()).toEqual(workshops);
  });

  it("loads nothing when nothing is saved", () => {
    expect(createBrowserWorkshopStore(memoryStorage()).load()).toBeNull();
  });

  it("discards a corrupt entry", () => {
    const storage = memoryStorage({ [STORAGE_KEY]: "{not json" });
    expect(createBrowserWorkshopStore(storage).load()).toBeNull();
    expect(storage.data.has(STORAGE_KEY)).toBe(false);
  });

  it("ignores an empty or non-list entry", () => {
    expect(createBrowserWorkshopStore(memoryStorage({ [STORAGE_KEY]: "[]" })).load()).toBeNull();
    expect(createBrowserWorkshopStore(memoryStorage({ [STORAGE_KEY]: "{}" })).load()).toBeNull();
  });

  it("drops a retired alphorn sample and keeps the other workshops", () => {
    const saved = cloneWorkshops();
    const storage = memoryStorage({
      [STORAGE_KEY]: JSON.stringify([...saved, { ...saved[0]!, id: "alphorn", title: "阿爾卑斯租車" }]),
    });
    expect(createBrowserWorkshopStore(storage).load()).toEqual(saved);
  });

  it("loads nothing when the only saved workshop is the retired alphorn sample", () => {
    const sample = cloneWorkshops()[0]!;
    const storage = memoryStorage({
      [STORAGE_KEY]: JSON.stringify([{ ...sample, id: "alphorn", title: "阿爾卑斯租車" }]),
    });
    expect(createBrowserWorkshopStore(storage).load()).toBeNull();
  });

  it("clears what it saved", () => {
    const storage = memoryStorage();
    const store = createBrowserWorkshopStore(storage);
    store.save(cloneWorkshops());
    store.clear();
    expect(store.load()).toBeNull();
  });
});
