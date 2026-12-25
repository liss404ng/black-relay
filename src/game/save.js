export const SAVE_VERSION = 1;
export const SAVE_KEY = 'black-relay.save.v1';

export function createSaveEnvelope(missionId, battle, ui = {}) {
  if (!missionId || !battle || !['player', 'ended'].includes(battle.phase)) {
    return null;
  }
  return {
    version: SAVE_VERSION,
    missionId,
    savedAt: new Date().toISOString(),
    battle: battle.createSnapshot(),
    ui: {
      selectedId: typeof ui.selectedId === 'string' ? ui.selectedId : null,
      mode: ['move', 'attack', 'ability'].includes(ui.mode) ? ui.mode : 'move',
      view: ui.view ?? null,
    },
  };
}

export function encodeSave(envelope) {
  return JSON.stringify(envelope);
}

export function decodeSave(raw, missionId) {
  if (typeof raw !== 'string' || !raw) return null;
  let envelope;
  try {
    envelope = JSON.parse(raw);
  } catch {
    return null;
  }
  if (
    !envelope ||
    envelope.version !== SAVE_VERSION ||
    envelope.missionId !== missionId ||
    !envelope.battle ||
    !Array.isArray(envelope.battle.units) ||
    !Array.isArray(envelope.battle.devices) ||
    !Array.isArray(envelope.battle.logs) ||
    !envelope.battle.stats ||
    !['player', 'ended'].includes(envelope.battle.phase)
  ) {
    return null;
  }
  return envelope;
}

export class SaveRepository {
  constructor(storage, key = SAVE_KEY) {
    this.storage = storage;
    this.key = key;
  }

  read(missionId) {
    try {
      const raw = this.storage?.getItem(this.key);
      if (raw == null) return null;
      const envelope = decodeSave(raw, missionId);
      if (!envelope) this.storage?.removeItem(this.key);
      return envelope;
    } catch {
      return null;
    }
  }

  write(envelope) {
    if (!envelope) return false;
    try {
      this.storage?.setItem(this.key, encodeSave(envelope));
      return Boolean(this.storage);
    } catch {
      return false;
    }
  }

  clear() {
    try {
      this.storage?.removeItem(this.key);
      return Boolean(this.storage);
    } catch {
      return false;
    }
  }
}
