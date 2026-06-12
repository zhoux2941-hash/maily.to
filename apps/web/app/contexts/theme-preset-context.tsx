import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  BUILT_IN_PRESETS,
  DEFAULT_PRESET,
  DEFAULT_RENDERER_THEME,
  deepMergeThemes,
  getPresetById,
  resolvePreset,
  type EditorThemeOptions,
  type RendererThemeOptions,
  type ThemePreset,
} from '@maily-to/shared';

const STORAGE_KEY = 'maily-theme-presets';

type StoredState = {
  activePresetId: string;
  activeOverrides?: {
    editorTheme?: Partial<EditorThemeOptions>;
    rendererTheme?: Partial<RendererThemeOptions>;
  };
  userPresets: ThemePreset[];
};

function loadStoredState(): StoredState {
  if (typeof window === 'undefined') {
    return {
      activePresetId: DEFAULT_PRESET.id,
      userPresets: [],
    };
  }

  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoredState;
      if (parsed.activePresetId && Array.isArray(parsed.userPresets)) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }

  return {
    activePresetId: DEFAULT_PRESET.id,
    userPresets: [],
  };
}

function saveStoredState(state: StoredState) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore
  }
}

type ThemePresetContextValue = {
  /** The currently active preset (with overrides resolved) */
  activePreset: ThemePreset;
  /** The resolved editor theme (from active preset + overrides) */
  editorTheme: EditorThemeOptions;
  /** The full renderer theme (DEFAULT_RENDERER_THEME merged with preset + editor fields) */
  rendererTheme: RendererThemeOptions;
  /** All available presets (built-in + user) */
  presets: ThemePreset[];
  /** Switch to a preset by ID */
  selectPreset: (
    id: string,
    overrides?: {
      editorTheme?: Partial<EditorThemeOptions>;
      rendererTheme?: Partial<RendererThemeOptions>;
    }
  ) => void;
  /** Update only the editor theme (e.g. from skeleton sidebar controls) */
  updateEditorTheme: (theme: EditorThemeOptions) => void;
  /** Save the current theme as a new user preset */
  savePreset: (name: string) => ThemePreset;
  /** Delete a user preset by ID */
  deletePreset: (id: string) => void;
};

const ThemePresetContext = createContext<ThemePresetContextValue | null>(null);

export function useThemePreset(): ThemePresetContextValue {
  const ctx = useContext(ThemePresetContext);
  if (!ctx) {
    throw new Error('useThemePreset must be used within a ThemePresetProvider');
  }
  return ctx;
}

type ThemePresetProviderProps = {
  children: ReactNode;
  /** Optional initial preset ID (e.g. from URL params in skeleton editor) */
  initialPresetId?: string;
  /** Optional initial overrides (e.g. from URL params in skeleton editor) */
  initialOverrides?: {
    editorTheme?: Partial<EditorThemeOptions>;
    rendererTheme?: Partial<RendererThemeOptions>;
  };
  /** If true, skip loading from localStorage and use initial props or default */
  skipLocalStorage?: boolean;
};

export function ThemePresetProvider(props: ThemePresetProviderProps) {
  const {
    children,
    initialPresetId,
    initialOverrides,
    skipLocalStorage = false,
  } = props;

  const stored = useMemo(() => {
    if (skipLocalStorage) {
      return null;
    }
    return loadStoredState();
  }, [skipLocalStorage]);

  const [activePresetId, setActivePresetId] = useState(
    initialPresetId || stored?.activePresetId || DEFAULT_PRESET.id
  );
  const [activeOverrides, setActiveOverrides] = useState<
    StoredState['activeOverrides']
  >(initialOverrides || stored?.activeOverrides);
  const [userPresets, setUserPresets] = useState<ThemePreset[]>(
    stored?.userPresets || []
  );

  // Track whether we've been initialized (to avoid persisting the initial render)
  const isInitialized = useRef(false);

  // Persist to localStorage whenever state changes (after initial render)
  useEffect(() => {
    if (!isInitialized.current) {
      isInitialized.current = true;
      return;
    }
    if (skipLocalStorage) return;

    saveStoredState({
      activePresetId,
      activeOverrides,
      userPresets,
    });
  }, [activePresetId, activeOverrides, userPresets, skipLocalStorage]);

  const activePreset = useMemo(() => {
    const base =
      getPresetById(activePresetId, userPresets) || DEFAULT_PRESET;
    return resolvePreset(base, activeOverrides);
  }, [activePresetId, activeOverrides, userPresets]);

  const editorTheme = activePreset.editorTheme;

  const rendererTheme = useMemo(() => {
    // Build a full renderer theme by merging:
    // 1. DEFAULT_RENDERER_THEME (base)
    // 2. preset.rendererTheme (preset-specific colors/fontSize)
    // 3. editor-level fields from activePreset.editorTheme (container, body, button, link, font)
    const base = deepMergeThemes(
      DEFAULT_RENDERER_THEME,
      activePreset.rendererTheme || {}
    );
    return deepMergeThemes(base, {
      container: activePreset.editorTheme.container,
      body: activePreset.editorTheme.body,
      button: activePreset.editorTheme.button,
      link: activePreset.editorTheme.link,
      font: activePreset.editorTheme.font,
    }) as RendererThemeOptions;
  }, [activePreset]);

  const presets = useMemo(
    () => [...BUILT_IN_PRESETS, ...userPresets],
    [userPresets]
  );

  const selectPreset = useCallback(
    (
      id: string,
      overrides?: {
        editorTheme?: Partial<EditorThemeOptions>;
        rendererTheme?: Partial<RendererThemeOptions>;
      }
    ) => {
      setActivePresetId(id);
      setActiveOverrides(overrides);
    },
    []
  );

  const updateEditorTheme = useCallback((theme: EditorThemeOptions) => {
    setActiveOverrides((prev) => ({
      ...prev,
      editorTheme: theme,
    }));
  }, []);

  const savePreset = useCallback(
    (name: string): ThemePreset => {
      const newPreset: ThemePreset = {
        id: `user-${Date.now()}`,
        name,
        editorTheme: activePreset.editorTheme,
        rendererTheme: activePreset.rendererTheme,
        isBuiltIn: false,
      };
      setUserPresets((prev) => [...prev, newPreset]);
      setActivePresetId(newPreset.id);
      setActiveOverrides(undefined);
      return newPreset;
    },
    [activePreset]
  );

  const deletePreset = useCallback(
    (id: string) => {
      setUserPresets((prev) => prev.filter((p) => p.id !== id));
      if (activePresetId === id) {
        setActivePresetId(DEFAULT_PRESET.id);
        setActiveOverrides(undefined);
      }
    },
    [activePresetId]
  );

  const value = useMemo<ThemePresetContextValue>(
    () => ({
      activePreset,
      editorTheme,
      rendererTheme,
      presets,
      selectPreset,
      updateEditorTheme,
      savePreset,
      deletePreset,
    }),
    [
      activePreset,
      editorTheme,
      rendererTheme,
      presets,
      selectPreset,
      updateEditorTheme,
      savePreset,
      deletePreset,
    ]
  );

  return (
    <ThemePresetContext.Provider value={value}>
      {children}
    </ThemePresetContext.Provider>
  );
}
