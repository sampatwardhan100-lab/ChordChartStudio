// Gives the web app a native "save + share" path inside the Android app.
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

const toBase64 = (blob) => new Promise((resolve, reject) => {
  const r = new FileReader();
  r.onload = () => resolve(String(r.result).split(',')[1]);
  r.onerror = () => reject(r.error);
  r.readAsDataURL(blob);
});

window.CCSNative = Capacitor.isNativePlatform() ? {
  async saveFile(filename, blob) {
    const data = await toBase64(blob);
    const { uri } = await Filesystem.writeFile({ path: filename, data, directory: Directory.Cache });
    try {
      await Share.share({ title: filename, url: uri, dialogTitle: 'Save or share' });
    } catch (e) {
      if (!/cancel/i.test(String(e && e.message))) throw e;
    }
  }
} : null;
