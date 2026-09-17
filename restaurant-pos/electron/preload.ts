/// <reference types="electron" />
/**
 * Electron Preload Script
 * Runs in a privileged context but exposes ONLY a narrow, typed API
 * to the renderer via contextBridge — no direct Node/Electron access.
 */

import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  // App metadata
  getVersion:      (): Promise<string>  => ipcRenderer.invoke('get-app-version'),
  getUserDataPath: (): Promise<string>  => ipcRenderer.invoke('get-user-data-path'),

  // Utilities
  openLogsFolder: (): Promise<void>    => ipcRenderer.invoke('open-logs-folder'),
  restartApp:     (): Promise<void>    => ipcRenderer.invoke('restart-app'),

  // Database
  updateDbUrl: (url: string): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('update-db-url', url),

  // Listen for backend crash events
  onBackendCrashed: (cb: (info: { code: number | null; signal: string | null }) => void) => {
    ipcRenderer.on('backend-crashed', (_event, info) => cb(info));
  },

  // Platform info
  platform: process.platform,
  isElectron: true,
});
