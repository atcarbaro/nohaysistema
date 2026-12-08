import { create } from "zustand";
import { archiveReward } from "./progression";
import {
  start,
  transition,
  type Command,
  type Game,
  type GameEvent,
} from "./game";
import { read, write, type Settings } from "../infrastructure/storage";
import {
  emptyProfile,
  unlocks,
  type Profile,
  type UnlockId,
} from "../content/week";
import { sound } from "../infrastructure/audio";

interface Store {
  game: Game | null;
  profile: Profile;
  unlock: (id: UnlockId) => void;
  settings: Settings;
  event?: GameEvent;
  serial: number;
  ready: boolean;
  saveFailed: boolean;
  playing: boolean;
  begin: () => void;
  resume: () => void;
  menu: () => void;
  dispatch: (command: Command) => void;
  configure: (settings: Partial<Settings>) => void;
}
export const useGame = create<Store>((set, get) => ({
  game: null,
  profile: emptyProfile,
  unlock: (id) => {
    const { profile } = get();
    if (
      !Object.hasOwn(unlocks, id) ||
      profile.unlocked.includes(id) ||
      profile.files < unlocks[id]
    )
      return;
    set({
      profile: {
        ...profile,
        files: profile.files - unlocks[id],
        unlocked: [...profile.unlocked, id],
      },
    });
  },
  settings: { untimed: false, sound: true, scale: 1, reducedMotion: false },
  serial: 0,
  ready: false,
  saveFailed: false,
  playing: false,
  begin: () =>
    set({
      game: start(
        crypto.getRandomValues(new Uint32Array(1))[0],
        get().profile.unlocked,
        get().profile.ledger[0],
      ),
      playing: true,
      event: undefined,
    }),
  resume: () => set({ playing: Boolean(get().game) }),
  menu: () => set({ playing: false }),
  configure: (settings) =>
    set((state) => ({ settings: { ...state.settings, ...settings } })),
  dispatch: (command) => {
    const { game, settings, serial, playing, profile } = get();
    if (!game || !playing) return;
    const [next, event] = transition(game, command, settings.untimed);
    if (next !== game || event) {
      const finished =
        next.phase === "ending" && game.phase !== "ending" && next.result;
      set({
        game: next,
        ...(finished
          ? {
              profile: {
                ...profile,
                files: profile.files + archiveReward(next),
                ledger: [
                  {
                    seed: next.seed,
                    name: next.name,
                    result: finished,
                    score: next.score,
                    build: next.build,
                  },
                  ...profile.ledger,
                ].slice(0, 30),
              },
            }
          : {}),
        ...(event
          ? { event, serial: serial + 1 }
          : command.type === "Tick"
            ? {}
            : { event: undefined }),
      });
      if (
        settings.sound &&
        (event?.type === "Stamp" || command.type === "CallNextCitizen")
      )
        sound(event?.type === "Stamp");
    }
  },
}));

export async function hydrate() {
  try {
    const save = await read();
    if (save)
      useGame.setState({
        game: save.game,
        settings: save.settings,
        profile: save.profile,
      });
  } catch {
    useGame.setState({ saveFailed: true });
  }
  useGame.setState({ ready: true });
  useGame.subscribe((state, previous) => {
    if (
      state.game === previous.game &&
      state.settings === previous.settings &&
      state.profile === previous.profile
    )
      return;
    void write({
      version: 6,
      profile: state.profile,
      game: state.game,
      settings: state.settings,
    }).catch(() => useGame.setState({ saveFailed: true }));
  });
}
