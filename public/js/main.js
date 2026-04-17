function initGeneratedImages() {
  if (typeof window.loadGeneratedMedia === 'function') {
    window.loadGeneratedMedia();
    return;
  }

  if (typeof window.loadGeneratedImages === 'function') {
    window.loadGeneratedImages();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  initGeneratedImages();
});
