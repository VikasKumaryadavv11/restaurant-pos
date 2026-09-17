/**
 * Type declarations for the Electron contextBridge API.
 * Exposed by electron/preload.ts via contextBridge.exposeInMainWorld('electronAPI', …)
 *
 * Available in the renderer as: window.electronAPI
 * When running in a browser (non-Electron), window.electronAPI is undefined.
 */

interface ElectronAPI {
  getVersion():      Promise<string>;
  getUserDataPath(): Promise<string>;
  openLogsFolder():  Promise<void>;
  restartApp():      Promise<void>;
  updateDbUrl(url: string): Promise<{ success: boolean; error?: string }>;
  onBackendCrashed(cb: (info: { code: number | null; signal: string | null }) => void): void;
  platform:   string;
  isElectron: boolean;
}

declare global {
  interface Window {
    electronAPI?: ElectronAPI;
  }
}

export {};
