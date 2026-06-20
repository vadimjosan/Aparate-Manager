const STORAGE_KEY = "aparate-manager-state";
const BACKUP_KEY = "aparate-manager-backups";
const MAX_BACKUPS = 12;
let memoryStore = {};

function getStorage() {
  try {
    return window.localStorage;
  } catch (error) {
    return {
      getItem(key) {
        return key in memoryStore ? memoryStore[key] : null;
      },
      setItem(key, value) {
        memoryStore[key] = String(value);
      }
    };
  }
}

export function createDefaultState() {
  return {
    version: 1,
    theme: "light",
    locations: [],
    preferences: {
      locationSearch: "",
      machineFilter: "all"
    },
    meta: {
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  };
}

function safeJsonParse(value, fallback) {
  if (!value) {
    return fallback;
  }

  try {
    return JSON.parse(value);
  } catch (error) {
    console.warn("Nu s-a putut citi JSON din storage.", error);
    return fallback;
  }
}

export function loadState() {
  const loaded = safeJsonParse(getStorage().getItem(STORAGE_KEY), null);

  if (!loaded || typeof loaded !== "object") {
    return createDefaultState();
  }

  return {
    ...createDefaultState(),
    ...loaded,
    preferences: {
      ...createDefaultState().preferences,
      ...(loaded.preferences || {})
    },
    meta: {
      ...createDefaultState().meta,
      ...(loaded.meta || {})
    }
  };
}

export function saveState(state) {
  const payload = {
    ...state,
    meta: {
      ...(state.meta || {}),
      updatedAt: new Date().toISOString()
    }
  };

  getStorage().setItem(STORAGE_KEY, JSON.stringify(payload));
  addBackup(payload);
  return payload;
}

export function addBackup(state) {
  const backups = getBackups();
  const snapshot = {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    summary: buildBackupSummary(state),
    state
  };

  backups.unshift(snapshot);
  getStorage().setItem(
    BACKUP_KEY,
    JSON.stringify(backups.slice(0, MAX_BACKUPS))
  );
}

function buildBackupSummary(state) {
  const locations = state.locations || [];
  const machines = locations.flatMap((location) => location.machines || []);
  const products = machines.flatMap((machine) => machine.products || []);

  return {
    locations: locations.length,
    machines: machines.length,
    products: products.length
  };
}

export function getBackups() {
  return safeJsonParse(getStorage().getItem(BACKUP_KEY), []);
}

export function restoreBackup(backupId) {
  const backup = getBackups().find((item) => item.id === backupId);
  if (!backup) {
    return null;
  }

  saveState(backup.state);
  return backup.state;
}

export function exportState(state) {
  return JSON.stringify(
    {
      ...state,
      exportedAt: new Date().toISOString()
    },
    null,
    2
  );
}

export function importState(rawJson) {
  const parsed = JSON.parse(rawJson);
  if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.locations)) {
    throw new Error("Fisierul importat nu are structura valida.");
  }

  const nextState = {
    ...createDefaultState(),
    ...parsed,
    meta: {
      ...(parsed.meta || {}),
      updatedAt: new Date().toISOString()
    }
  };

  return saveState(nextState);
}

export function saveStateWithoutBackup(state) {
  const payload = {
    ...state,
    meta: {
      ...(state.meta || {}),
      updatedAt: new Date().toISOString()
    }
  };

  getStorage().setItem(STORAGE_KEY, JSON.stringify(payload));
  return payload;
}
