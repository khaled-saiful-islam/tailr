import { act, renderHook } from "@testing-library/react";
import { useVersionedAutosave } from "../useVersionedAutosave";

interface Server {
  text: string;
  version: number;
}

interface Save {
  body: { value: string; version: number };
  callbacks: {
    onSuccess: (version: number) => void;
    onError: (error: unknown) => void;
  };
}

function setup(server: Server = { text: "first", version: 1 }) {
  const saves: Save[] = [];
  const refetch = vi.fn(async () => server);
  const hook = renderHook(() =>
    useVersionedAutosave<Server, string>({
      data: server,
      read: (answer) => ({ value: answer.text, version: answer.version }),
      save: (body, callbacks) => saves.push({ body, callbacks }),
      // A new function every render, as the pages pass it.
      refetch: () => refetch(),
    }),
  );
  return { ...hook, saves, refetch };
}

describe("versioned autosave", () => {
  it("saves waiting edits at once for whenSaved, then gives their version", async () => {
    const { result, saves } = setup();
    act(() => result.current.update(() => "typed"));
    let version: number | undefined;
    act(() => {
      void result.current.whenSaved().then((saved) => (version = saved));
    });
    expect(saves).toHaveLength(1); // now, not after the pause
    expect(saves[0]!.body).toEqual({ value: "typed", version: 1 });
    expect(version).toBeUndefined();
    await act(async () => saves[0]!.callbacks.onSuccess(2));
    expect(version).toBe(2);
  });

  it("waits for a save already on its way", async () => {
    const { result, saves } = setup();
    act(() => result.current.update(() => "typed"));
    act(() => result.current.saveNow());
    let version: number | undefined;
    act(() => {
      void result.current.whenSaved().then((saved) => (version = saved));
    });
    expect(saves).toHaveLength(1); // no second save of the same words
    await act(async () => saves[0]!.callbacks.onSuccess(2));
    expect(version).toBe(2);
  });

  it("answers at once when nothing is waiting", async () => {
    const { result, saves } = setup();
    await expect(result.current.whenSaved()).resolves.toBe(1);
    expect(saves).toHaveLength(0);
  });

  it("fails whenSaved with the save's error", async () => {
    const { result, saves } = setup();
    act(() => result.current.update(() => "typed"));
    let failure: unknown;
    act(() => {
      void result.current.whenSaved().catch((error) => (failure = error));
    });
    const conflict = new Error("Your CV was changed somewhere else.");
    await act(async () => saves[0]!.callbacks.onError(conflict));
    expect(failure).toBe(conflict);
  });

  it("replace loads a server answer without fetching, and later saves build on it", async () => {
    const { result, saves, refetch } = setup();
    act(() => result.current.update(() => "typed"));
    act(() => result.current.replace({ text: "from the server", version: 5 }));
    expect(result.current.value).toBe("from the server");
    expect(refetch).not.toHaveBeenCalled();
    act(() => result.current.update(() => "more"));
    act(() => result.current.saveNow());
    expect(saves.at(-1)!.body).toEqual({ value: "more", version: 5 });
  });

  it("keeps reload the same between renders, so effects can depend on it", () => {
    const { result, rerender } = setup();
    const first = result.current.reload;
    rerender();
    expect(result.current.reload).toBe(first);
  });
});
