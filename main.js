const { app, BrowserWindow, Menu, Notification } = require('electron');
const path = require('path');
app.setName('Raven');
const { registerIpc } = require('./src/ipc');
const unsubServer = require('./src/unsub-server');

let mainWindow;
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1320, height: 880, minWidth: 1040, minHeight: 680,
    titleBarStyle: 'hiddenInset', backgroundColor: '#ffffff',
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  });
  mainWindow.loadFile('index.html');
}
app.whenReady().then(() => {
  global.__ravenUserData = app.getPath('userData');
  registerIpc(() => mainWindow);
  createWindow();
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' },
  ]));
  unsubServer.start();
  mainWindow.webContents.once('did-finish-load', () => {
    try {
      const mailer = require('./src/mailer');
      const emit = (data) => {
        mainWindow.webContents.send('send:progress', data);
        // Fire a macOS/system notification when a send completes
        if (data.done && Notification.isSupported()) {
          const body = data.failed > 0
            ? `${data.sent} sent, ${data.failed} failed`
            : `${data.sent} emails delivered successfully`;
          new Notification({ title: 'Raven — Send complete', body, silent: false }).show();
        }
      };
      mailer.resumableSends().forEach(s => mailer.resume(s.id, emit));
      // Poll every 60 s for campaigns with scheduled_at <= now
      setInterval(() => {
        try { mailer.startScheduled(emit); } catch {}
      }, 60000);
    } catch (e) { /* mailer not present yet during early scaffold */ }
  });
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { unsubServer.stop(); if (process.platform !== 'darwin') app.quit(); });
