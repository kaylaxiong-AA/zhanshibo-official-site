async function loadGeneratedMedia(manifestUrl = '/data/generated-media.json') {
  try {
    const resp = await fetch(manifestUrl, { cache: 'no-store' });
    if (!resp.ok) {
      const imageResp = await fetch('/data/generated-images.json', { cache: 'no-store' });
      if (!imageResp.ok) {
        throw new Error(`manifest load failed: ${resp.status}`);
      }
      const imageManifest = await imageResp.json();
      applyImageBindings(imageManifest.images || []);
      return imageManifest;
    }

    const manifest = await resp.json();
    applyImageBindings(manifest.images || []);
    applyVideoBindings(manifest.videos || []);
    return manifest;
  } catch (error) {
    console.error('加载媒体清单失败:', error);
    return null;
  }
}

function applyImageBindings(images) {
  const imageMap = new Map(images.map((item) => [item.key, item.url]));

  // Declarative mapping:
  // - img[data-image-key] => set src
  // - [data-bg-image-key] => set background-image
  document.querySelectorAll('img[data-image-key]').forEach((el) => {
    const key = el.getAttribute('data-image-key');
    const url = key ? imageMap.get(key) : null;
    if (url) {
      el.setAttribute('src', url);
    }
  });

  document.querySelectorAll('[data-bg-image-key]').forEach((el) => {
    const key = el.getAttribute('data-bg-image-key');
    const url = key ? imageMap.get(key) : null;
    if (url) {
      el.style.backgroundImage = `url("${url}")`;
    }
  });
}

function applyVideoBindings(videos) {
  const videoMap = new Map(videos.map((item) => [item.key, item]));

  document.querySelectorAll('video[data-video-key]').forEach((el) => {
    const key = el.getAttribute('data-video-key');
    const item = key ? videoMap.get(key) : null;
    if (!item || !item.url || item.missing) {
      el.setAttribute('data-missing', 'true');
      return;
    }

    el.setAttribute('src', item.url);
    el.removeAttribute('data-missing');
    el.load();
  });
}

window.loadGeneratedMedia = loadGeneratedMedia;
window.loadGeneratedImages = loadGeneratedMedia;
