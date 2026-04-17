const express = require('express');
const fs = require('node:fs/promises');
const path = require('node:path');

const app = express();
const port = Number(process.env.PORT || 3000);
const publicDir = path.join(__dirname, 'public');
const dbDir = path.join(__dirname, 'database');
const messageFile = path.join(dbDir, 'messages.json');

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(publicDir));

app.get('/healthz', (_req, res) => {
  res.json({ ok: true, service: 'zhan-shi-bo-website' });
});

app.post('/api/messages', async (req, res) => {
  try {
    const payload = normalizeMessage(req.body || {});
    const errors = validateMessage(payload);
    if (errors.length > 0) {
      return res.status(400).json({
        ok: false,
        message: '参数校验失败',
        errors
      });
    }

    const record = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      ...payload,
      createdAt: new Date().toISOString()
    };

    const allMessages = await readMessages();
    allMessages.push(record);
    await writeMessages(allMessages);

    return res.status(201).json({
      ok: true,
      message: '留言提交成功，我们会尽快联系你。',
      data: { id: record.id, createdAt: record.createdAt }
    });
  } catch (error) {
    console.error('POST /api/messages failed:', error);
    return res.status(500).json({
      ok: false,
      message: '服务器繁忙，请稍后重试。'
    });
  }
});

app.get('*', (_req, res) => {
  res.sendFile(path.join(publicDir, 'index.html'));
});

app.listen(port, () => {
  console.log(`Server running: http://localhost:${port}`);
});

function normalizeMessage(body) {
  return {
    name: String(body.name || '').trim(),
    phone: String(body.phone || '').trim(),
    city: String(body.city || '').trim(),
    demand: String(body.demand || '').trim()
  };
}

function validateMessage(payload) {
  const errors = [];
  if (!payload.name) errors.push('姓名不能为空');
  if (!payload.phone) errors.push('联系电话不能为空');
  if (!/^[0-9+\-\s]{6,20}$/.test(payload.phone)) errors.push('联系电话格式不正确');
  if (!payload.demand) errors.push('需求描述不能为空');
  return errors;
}

async function readMessages() {
  try {
    const text = await fs.readFile(messageFile, 'utf8');
    const parsed = JSON.parse(text);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      return [];
    }
    throw error;
  }
}

async function writeMessages(messages) {
  await fs.mkdir(dbDir, { recursive: true });
  await fs.writeFile(messageFile, `${JSON.stringify(messages, null, 2)}\n`, 'utf8');
}
