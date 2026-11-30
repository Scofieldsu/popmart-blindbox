const app = document.getElementById('app');
if (app) {
  app.textContent = '萌爪卡盒 · 开发中';
  if (import.meta.env.DEV) {
    const link = document.createElement('a');
    link.href = '/dev/gallery.html';
    link.textContent = '卡面画廊';
    link.style.marginLeft = '12px';
    app.append(link);
  }
}
