const PRESETS = {
  production: 'https://atr-resturant.onrender.com/api',
  // Update this address if the development machine moves to another network.
  local: 'http://10.28.38.250:5000/api', // TEMP-LOCAL-TEST: local device backend; revert before APK build.
};

let currentBaseUrl = PRESETS.local; // TEMP-LOCAL-TEST: was PRESETS.production ('https://atr-resturant.onrender.com/api'); revert before APK build.

export function setApiPreset(presetName) {
  const url = PRESETS[presetName];
  if (!url) {
    throw new Error(
      `Preset "${presetName}" is empty. Set a URL in src/api/config.js first.`,
    );
  }
  currentBaseUrl = url;
}

export function setBaseUrl(url) {
  if (!url) {
    throw new Error('setBaseUrl requires a non-empty URL');
  }
  currentBaseUrl = url;
}

export function getBaseUrl() {
  return currentBaseUrl;
}

// Socket.IO shares the host/port with the REST API but not the `/api` prefix.
export function getSocketUrl() {
  return currentBaseUrl.replace(/\/api\/?$/, '');
}

export { PRESETS };
