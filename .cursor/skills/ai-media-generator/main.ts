import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

type GenerateImageOptions = {
  size?: '1024x1024' | '1536x1024' | '1024x1536' | '1792x1024' | '1024x1792';
  model?: string;
  filename?: string;
};

type AIMediaGeneratorConfig = {
  openaiApiKey?: string;
  outputDir: string;
};

type GenerateResult = {
  path: string;
  revisedPrompt?: string;
};

export class AIMediaGenerator {
  private readonly apiKey: string;
  private readonly outputDir: string;

  constructor(config: AIMediaGeneratorConfig) {
    if (!config.openaiApiKey) {
      throw new Error('AIMediaGenerator 初始化失败：缺少 OPENAI_API_KEY。');
    }

    this.apiKey = config.openaiApiKey;
    this.outputDir = config.outputDir;
  }

  async generateImage(desc: string, options: GenerateImageOptions = {}): Promise<GenerateResult> {
    await mkdir(this.outputDir, { recursive: true });

    const body = {
      model: options.model ?? 'gpt-image-1',
      prompt: desc,
      size: options.size ?? '1024x1024'
    };

    const response = await fetch('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(body)
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`图片生成失败: ${response.status} ${errText}`);
    }

    const json = (await response.json()) as {
      data?: Array<{ b64_json?: string; url?: string; revised_prompt?: string }>;
    };

    const first = json.data?.[0];
    if (!first) {
      throw new Error('图片生成失败：API 未返回图片数据。');
    }

    let imageBuffer: Buffer;
    if (first.b64_json) {
      imageBuffer = Buffer.from(first.b64_json, 'base64');
    } else if (first.url) {
      const imageResp = await fetch(first.url);
      if (!imageResp.ok) {
        throw new Error(`图片下载失败: ${imageResp.status}`);
      }
      imageBuffer = Buffer.from(await imageResp.arrayBuffer());
    } else {
      throw new Error('图片生成失败：返回结果既没有 b64_json 也没有 url。');
    }

    const filename = options.filename ?? `${slugify(desc)}-${Date.now()}.png`;
    const targetPath = path.join(this.outputDir, filename);
    await writeFile(targetPath, imageBuffer);

    return {
      path: targetPath,
      revisedPrompt: first.revised_prompt
    };
  }
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '') || 'generated-image';
}
