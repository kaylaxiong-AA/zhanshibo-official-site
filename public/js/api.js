async function submitMessage(payload) {
  const resp = await fetch('/api/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.message || '提交失败');
  }

  return data;
}

window.websiteApi = {
  submitMessage
};
