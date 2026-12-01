import { act, renderHook, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  createPrimitive,
  newPrimitiveScene as expressionScene,
  type PrimitiveScene as Scene,
} from "../../core/primitives/schema";
import { usePrimitiveStore as useSceneStore } from "./usePrimitiveStore";
import {
  CANVAS_WORKSPACE_FORMAT,
  CANVAS_WORKSPACE_ID,
} from "../../core/scene/formats";

const cloud = vi.hoisted(() => ({
  rows: new Map<string, { scene: Scene; revision: number }>(),
  fullReads: [] as string[][],
  pages: [] as number[],
}));
vi.mock("../../lib/supabase/client", () => ({
  supabase: {
    from: () => ({
      select: () => {
        const query = {
          eq: () => query,
          order: () => query,
          range: (start: number, end: number) => {
            cloud.pages.push(start);
            return Promise.resolve({
              data: [...cloud.rows.values()].filter((row) =>
                row.scene.format === "primitive-scene"
              ).sort((a, b) => a.scene.id.localeCompare(b.scene.id)).slice(
                start,
                end + 1,
              ).map((row) => ({
                id: row.scene.id,
                revision: row.revision,
                scene_title: row.scene.title,
              })),
              error: null,
            });
          },
          in: (_key: string, ids: string[]) => {
            cloud.fullReads.push(ids);
            return Promise.resolve({
              data: ids.flatMap((id) => {
                const row = cloud.rows.get(id);
                return row ? [structuredClone(row)] : [];
              }),
              error: null,
            });
          },
        };
        return query;
      },
      insert: (row: { scene: Scene; revision: number }) => ({
        select: () => ({
          single: () => {
            if (cloud.rows.has(row.scene.id)) {
              return Promise.resolve({ data: null, error: { code: "23505" } });
            }
            cloud.rows.set(row.scene.id, structuredClone(row));
            return Promise.resolve({
              data: { revision: row.revision },
              error: null,
            });
          },
        }),
      }),
      update: (change: { scene: Scene; revision: number }) => {
        const filters: Record<string, unknown> = {};
        const query = {
          eq: (key: string, value: unknown) => {
            filters[key] = value;
            return query;
          },
          select: () => ({
            maybeSingle: () => {
              const row = cloud.rows.get(String(filters.id));
              if (row?.revision !== filters.revision) {
                return Promise.resolve({
                  data: null,
                  error: null,
                });
              }
              cloud.rows.set(String(filters.id), structuredClone(change));
              return Promise.resolve({
                data: { revision: change.revision },
                error: null,
              });
            },
          }),
        };
        return query;
      },
      delete: () => {
        const filters: Record<string, unknown> = {};
        const query = {
          eq: (key: string, value: unknown) => {
            filters[key] = value;
            return query;
          },
          select: () => ({
            maybeSingle: () => {
              const row = cloud.rows.get(String(filters.id));
              if (!row || row.revision !== filters.revision) {
                return Promise.resolve({ data: null, error: null });
              }
              cloud.rows.delete(String(filters.id));
              return Promise.resolve({ data: { id: filters.id }, error: null });
            },
          }),
        };
        return query;
      },
    }),
  },
}));

beforeEach(() => {
  cloud.rows.clear();
  cloud.fullReads.length = 0;
  cloud.pages.length = 0;
  localStorage.clear();
});
afterEach(() => {
  vi.restoreAllMocks();
});

it("keeps expression scenes independent from the legacy workspace", async () => {
  const scene = expressionScene("sin(x)");
  cloud.rows.set(scene.id, { scene, revision: 1 });
  cloud.rows.set(CANVAS_WORKSPACE_ID, {
    scene: {
      id: CANVAS_WORKSPACE_ID,
      format: CANVAS_WORKSPACE_FORMAT,
    } as unknown as Scene,
    revision: 1,
  });
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  expect(result.current.scene).toEqual(scene);
  expect(result.current.notice).toBe("");
  expect(cloud.rows.size).toBe(2);
});

it("loads the cloud library on a new device without uploading an empty default", async () => {
  const scene = expressionScene("sin(x)");
  cloud.rows.set(scene.id, { scene, revision: 1 });
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  expect(result.current.scene).toEqual(scene);
  expect(cloud.rows.size).toBe(1);
});

it("saves edits with revisions and refreshes another device's changes", async () => {
  const scene = expressionScene("x^2");
  cloud.rows.set(scene.id, { scene, revision: 1 });
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  act(() => {
    result.current.setScene((s) => ({ ...s, title: "Edited locally" }));
  });
  await waitFor(() => expect(cloud.rows.get(scene.id)?.revision).toBe(2));
  const row = cloud.rows.get(scene.id)!;
  cloud.rows.set(scene.id, {
    scene: { ...row.scene, title: "Edited remotely" },
    revision: 3,
  });
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
    await Promise.resolve();
  });
  await waitFor(() =>
    expect(result.current.scene.title).toBe("Edited remotely")
  );
});

it("preserves both versions after simultaneous device edits", async () => {
  const scene = expressionScene("x^2");
  cloud.rows.set(scene.id, { scene, revision: 1 });
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  act(() => {
    result.current.setScene((s) => ({ ...s, title: "Local work" }));
  });
  cloud.rows.set(scene.id, {
    scene: { ...scene, title: "Remote work" },
    revision: 2,
  });
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
    await Promise.resolve();
  });
  await waitFor(() => expect(result.current.scenes).toHaveLength(2));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  expect(result.current.scene.title).toBe("Local work (copia local)");
  expect(cloud.rows.get(scene.id)?.scene.title).toBe("Remote work");
  expect(cloud.rows.size).toBe(2);
});

it("restores guest primitive scenes with their shared variables", () => {
  const first = renderHook(() => useSceneStore("guest"));
  act(() => {
    first.result.current.setScene((s) => ({
      ...s,
      variables: s.variables.map((v) => ({ ...v, value: 3 })),
    }));
  });
  const id = first.result.current.scene.id;
  first.unmount();
  const next = renderHook(() => useSceneStore("guest"));
  expect(next.result.current.scene.id).toBe(id);
  expect(next.result.current.scene.variables[0]?.value).toBe(3);
  expect(cloud.rows.size).toBe(0);
});

it("paginates metadata and downloads only opened or changed content", async () => {
  for (let i = 0; i < 30; i++) {
    const scene = {
      ...expressionScene(),
      id: `scene-${String(i).padStart(2, "0")}`,
    };
    cloud.rows.set(scene.id, { scene, revision: 1 });
  }
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  expect(result.current.scenes).toHaveLength(30);
  expect(cloud.pages).toEqual([0, 25]);
  expect(cloud.fullReads.flat()).toEqual(["scene-00"]);
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
    await Promise.resolve();
  });
  await waitFor(() => expect(result.current.status).toBe("saved"));
  expect(cloud.fullReads.flat()).toEqual(["scene-00"]);
  act(() => result.current.open("scene-29"));
  await waitFor(() => expect(result.current.scene.id).toBe("scene-29"));
  expect(cloud.fullReads.flat()).toEqual(["scene-00", "scene-29"]);
});

it("removes a saved scene without resurrecting it on another refresh", async () => {
  const scene = expressionScene();
  cloud.rows.set(scene.id, { scene, revision: 1 });
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  let removed = false;
  await act(async () => {
    removed = await result.current.remove(scene.id);
  });
  expect(removed).toBe(true);
  expect(cloud.rows.has(scene.id)).toBe(false);
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
    await Promise.resolve();
  });
  await waitFor(() => expect(result.current.status).toBe("saved"));
  expect(result.current.scene.id).not.toBe(scene.id);
  expect(cloud.rows.has(scene.id)).toBe(false);
});

it("honors a remote deletion and preserves unsaved work as a different scene", async () => {
  const scene = expressionScene();
  cloud.rows.set(scene.id, { scene, revision: 1 });
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  act(() => {
    result.current.setScene((s) => ({ ...s, title: "Unsaved work" }));
  });
  cloud.rows.delete(scene.id);
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
    await Promise.resolve();
  });
  await waitFor(() => expect(result.current.status).toBe("saved"));
  expect(result.current.scene.title).toBe("Unsaved work (copia local)");
  expect(result.current.scene.id).not.toBe(scene.id);
  expect(cloud.rows.has(scene.id)).toBe(false);
});

it("does not resurrect a cloud deletion when browser storage becomes read-only", async () => {
  const scene = expressionScene();
  cloud.rows.set(scene.id, { scene, revision: 1 });
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error("quota");
  });
  await act(async () => {
    expect(await result.current.remove(scene.id)).toBe(true);
  });
  await act(async () => {
    window.dispatchEvent(new Event("focus"));
    await Promise.resolve();
  });
  await waitFor(() => expect(result.current.status).toBe("saved"));
  expect(cloud.rows.has(scene.id)).toBe(false);
  expect(result.current.scene.id).not.toBe(scene.id);
});

it("frees a quota slot when other scenes exist only in the remote catalog",async()=>{
  for(let i=0;i<30;i++){const scene={...expressionScene(),id:`scene-${String(i).padStart(2,"0")}`};cloud.rows.set(scene.id,{scene,revision:1});}
  const {result}=renderHook(()=>useSceneStore("account"));
  await waitFor(()=>expect(result.current.status).toBe("saved"));
  await act(async()=>{expect(await result.current.remove("scene-00")).toBe(true);});
  expect(result.current.scene.id).toBe("scene-01");
  await act(async()=>{window.dispatchEvent(new Event("focus"));await Promise.resolve();});
  await waitFor(()=>expect(result.current.status).toBe("saved"));
  expect(cloud.rows.size).toBe(29);
  expect(result.current.scenes).toHaveLength(29);
});

it("closes saved tabs without deleting their JSON and reopens them from the catalog", async () => {
  const scene = expressionScene("Fracciones");
  cloud.rows.set(scene.id, { scene, revision: 1 });
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  await act(async () => { expect(await result.current.close(scene.id, false)).toBe(true); });
  expect(result.current.tabs.some(s => s.id === scene.id)).toBe(false);
  expect(result.current.scenes.some(s => s.id === scene.id)).toBe(true);
  expect(cloud.rows.has(scene.id)).toBe(true);
  act(() => result.current.open(scene.id));
  expect(result.current.scene.title).toBe("Fracciones");
  expect(result.current.tabs.some(s => s.id === scene.id)).toBe(true);
});

it("discards edits to the opened version while preserving the saved document", async () => {
  const scene = expressionScene("Original");
  cloud.rows.set(scene.id, { scene, revision: 1 });
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  act(() => { result.current.setScene(s => ({ ...s, title: "Cambios descartables" })); });
  await act(async () => { expect(await result.current.close(scene.id, true)).toBe(true); });
  await waitFor(() => expect(cloud.rows.get(scene.id)?.scene.title).toBe("Original"));
  act(() => result.current.open(scene.id));
  expect(result.current.scene.title).toBe("Original");
});

it.each(["account", "guest"])("keeps a restored chat-only document when discarding changes as %s", async (owner) => {
  const scene = expressionScene("Saved conversation");
  scene.conversation = [{ role: "user", content: "Keep this saved conversation" }];
  localStorage.setItem(`fontex-primitives-v2:${owner}`, JSON.stringify({ activeId: scene.id, scenes: [scene] }));
  if (owner === "account") cloud.rows.set(scene.id, { scene, revision: 1 });
  const { result } = renderHook(() => useSceneStore(owner));
  await waitFor(() => expect(result.current.status).toBe(owner === "account" ? "saved" : "local"));
  act(() => { result.current.setScene(s => ({ ...s, title: "Discard this title" })); });
  await act(async () => { expect(await result.current.close(scene.id, true)).toBe(true); });
  expect(result.current.scenes.some(s => s.id === scene.id)).toBe(true);
  act(() => { result.current.open(scene.id); });
  expect(result.current.scene).toEqual(scene);
  if (owner === "account") expect(cloud.rows.get(scene.id)?.scene).toEqual(scene);
});

it("still discards a new draft after it has been autosaved", async () => {
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  const id = result.current.scene.id;
  act(() => { result.current.setScene(s => ({ ...s, title: "New draft" })); });
  await waitFor(() => expect(cloud.rows.get(id)?.scene.title).toBe("New draft"));
  await act(async () => { expect(await result.current.close(id, true)).toBe(true); });
  expect(cloud.rows.has(id)).toBe(false);
});

it("keeps the opened baseline after a local autosave", async () => {
  const scene = expressionScene("Original");
  cloud.rows.set(scene.id, { scene, revision: 1 });
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  act(() => { result.current.setScene(s => ({ ...s, title: "Autosaved edit" })); });
  await waitFor(() => expect(cloud.rows.get(scene.id)?.scene.title).toBe("Autosaved edit"));
  act(() => { window.dispatchEvent(new Event("focus")); });
  await waitFor(() => expect(result.current.status).toBe("saved"));
  await act(async () => { expect(await result.current.close(scene.id, true)).toBe(true); });
  expect(cloud.rows.get(scene.id)?.scene).toEqual(scene);
});

it("preserves the latest accepted remote content when discarding a local edit", async () => {
  const scene = expressionScene("Original");
  const note = createPrimitive("math_block", scene);
  note.data.markdownContent = "Original derivation";
  scene.primitives.push(note);
  cloud.rows.set(scene.id, { scene, revision: 1 });
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  const remote = { ...scene, title: "From device B", primitives: [{ ...note, data: { ...note.data, markdownContent: "New derivation from device B" } }] };
  cloud.rows.set(scene.id, { scene: remote, revision: 2 });
  act(() => { window.dispatchEvent(new Event("focus")); });
  await waitFor(() => expect(result.current.scene.title).toBe(remote.title));
  act(() => { result.current.setScene(s => ({ ...s, title: "Local title to discard" })); });
  await act(async () => { expect(await result.current.close(scene.id, true)).toBe(true); });
  expect(cloud.rows.get(scene.id)?.scene).toEqual(remote);
});

it("keeps a recovered conflict copy when closing it without changes", async () => {
  const scene = expressionScene("Original");
  cloud.rows.set(scene.id, { scene, revision: 1 });
  const { result } = renderHook(() => useSceneStore("account"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  act(() => { result.current.setScene(s => ({ ...s, title: "Local work" })); });
  cloud.rows.set(scene.id, { scene: { ...scene, title: "Remote work" }, revision: 2 });
  act(() => { window.dispatchEvent(new Event("focus")); });
  await waitFor(() => expect(result.current.scene.title).toBe("Local work (copia local)"));
  await waitFor(() => expect(result.current.status).toBe("saved"));
  const copy = result.current.scene;
  await act(async () => { expect(await result.current.close(copy.id, true)).toBe(true); });
  expect(cloud.rows.get(copy.id)?.scene).toEqual(copy);
  expect(cloud.rows.get(scene.id)?.scene.title).toBe("Remote work");
});

it("keeps edits from both tabs when they changed the same locally saved scene", async () => {
  const owner = "guest:concurrent";
  const scene = expressionScene("Clase original");
  const key = `fontex-primitives-v2:${owner}`;
  localStorage.setItem(key, JSON.stringify({ activeId: scene.id, scenes: [scene] }));
  const first = renderHook(() => useSceneStore(owner));
  const second = renderHook(() => useSceneStore(owner));

  await act(async () => {
    first.result.current.setScene({ ...scene, title: "Primera edición" });
    await first.result.current.save();
  });
  await act(async () => {
    second.result.current.setScene({ ...scene, title: "Segunda edición" });
    await second.result.current.save();
  });

  const restored = renderHook(() => useSceneStore(owner));
  expect(restored.result.current.scenes.map((item) => item.title)).toEqual([
    "Primera edición", "Segunda edición (copia local)",
  ]);
  expect(restored.result.current.scene.title).toBe("Segunda edición (copia local)");
});

it("merges independent local changes without resurrecting an unrelated deletion", async () => {
  const owner = "guest:separate";
  const firstScene = expressionScene("Primera clase");
  const secondScene = expressionScene("Segunda clase");
  localStorage.setItem(`fontex-primitives-v2:${owner}`, JSON.stringify({
    activeId: firstScene.id, scenes: [firstScene, secondScene],
  }));
  const first = renderHook(() => useSceneStore(owner));
  const second = renderHook(() => useSceneStore(owner));

  await act(async () => {
    await first.result.current.remove(secondScene.id);
    await first.result.current.save();
  });
  await act(async () => {
    second.result.current.setScene({ ...firstScene, title: "Primera clase editada" });
    await second.result.current.save();
  });

  const restored = renderHook(() => useSceneStore(owner));
  expect(restored.result.current.scenes.map((item) => item.title)).toEqual(["Primera clase editada"]);
});
