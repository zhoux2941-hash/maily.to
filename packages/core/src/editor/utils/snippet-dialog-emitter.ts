/**
 * Minimal event emitter for triggering the snippet dialog from slash commands.
 * This bridges the synchronous slash command system with React state management.
 */

type Listener = () => void;

class SnippetDialogEmitter {
  private listeners: Set<Listener> = new Set();

  open() {
    this.listeners.forEach((fn) => fn());
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }
}

export const snippetDialogEmitter = new SnippetDialogEmitter();
