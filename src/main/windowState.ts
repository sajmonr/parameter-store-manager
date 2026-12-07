/**
 * Remembers the main window's size, place and maximized state in
 * window-state.json in userData, so it reopens as it was closed. The first
 * launch, or a saved place on a display that is gone, gets the default
 * size (see ./windowBounds).
 */
import { readFileSync, writeFileSync } from 'fs';
import path from 'path';
import { app, screen } from 'electron';
import type { BrowserWindow } from 'electron';
import log from 'electron-log/main';
import { initialWindowState, parseWindowState } from './windowBounds';
import type { WindowState } from './windowBounds';

const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');

const readSaved = () => {
  try {
    return parseWindowState(JSON.parse(readFileSync(stateFile(), 'utf8')));
  } catch {
    // No file yet, or a damaged one: the default size.
    return null;
  }
};

// Where to open the window. Needs the app to be ready, for the displays.
export const loadWindowState = (): WindowState =>
  initialWindowState(
    readSaved(),
    screen.getPrimaryDisplay().workArea,
    screen.getAllDisplays().map(display => display.workArea)
  );

// Saves the window's state when it closes. A maximized or full-screen
// window keeps the size it had before, to go back to.
export const rememberWindowState = (win: BrowserWindow) => {
  win.on('close', () => {
    const state: WindowState = {
      ...win.getNormalBounds(),
      maximized: win.isMaximized()
    };
    try {
      writeFileSync(stateFile(), JSON.stringify(state));
    } catch (error) {
      // A convenience: the next launch just opens at the default size.
      log.warn("Couldn't save the window size", error);
    }
  });
};
