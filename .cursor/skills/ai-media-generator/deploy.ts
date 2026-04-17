import 'dotenv/config';
import { exec } from 'node:child_process';
import { copyFile, mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import { AIMediaGenerator } from './main';

type MediaType = 'image' | 'video';
type GenerationMode = 'all' | 'image' | 'video';
type SourcePreference = 'local' | 'generated' | 'mixed';

type CliOptions = {
  task: string;
  mode: GenerationMode;
  page: string;
  assetFiles: string[];
  assetDirs: string[];
  recursive: boolean;
  prefer: SourcePreference;
  mappingFile: string;
  dryRun: boolean;
};

type LocalAsset = {
  path: string;
  filename: string;
  mediaType: MediaType;
  origin: 'asset-file' | 'asset-dir';
};

type IgnoredAsset = {
  path: string;
  reason: string;
};

type SlotPlan = {
  key: string;
  mediaType: MediaType;
  assigned: boolean;
  sourceType?: 'local' | 'generated';
  sourcePath?: string;
  reason: string;
  outputPath: string;
  outputUrl: string;
  provider?: string;
  model?: string;
  prompt?: string;
  errorCode?: string;
};

const run = promisify(exec);
const frontendImageDir = process.env.FRONTEND_IMAGE_DIR ?? './public/images/generated';
const frontendImageUrlPrefix = normalizeUrlPrefix(
  process.env.FRONTEND_IMAGE_URL_PREFIX ?? '/images/generated'
);
const frontendImageManifestPath =
  process.env.FRONTEND_IMAGE_MANIFEST ?? './public/data/generated-images.json';
const frontendVideoDir = process.env.FRONTEND_VIDEO_DIR ?? './public/videos/generated';
const frontendVideoUrlPrefix = normalizeUrlPrefix(
  process.env.FRONTEND_VIDEO_URL_PREFIX ?? '/videos/generated'
);
const frontendVideoSourceDir = process.env.VIDEO_SOURCE_DIR ?? './media/videos';
const videoMappingFilePath = process.env.VIDEO_MAPPING_FILE ?? './media/videos/mapping.json';
const frontendMediaManifestPath =
  process.env.FRONTEND_MEDIA_MANIFEST ?? './public/data/generated-media.json';
const dryRunReportPath = process.env.DRY_RUN_REPORT_PATH ?? './dry-run-report.json';
const imageExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp', '.avif']);
const videoExtensions = new Set(['.mp4', '.webm', '.mov']);

const imagesToGenerate = [
  {
    key: 'homeHero',
    desc: 'premium artistic wall paint showroom, elegant architecture, cinematic lighting',
    options: { size: '1792x1024', filename: 'home-hero.png' }
  },
  {
    key: 'aboutBrand',
    desc: 'close-up artistic coating texture wall, luxury neutral tones, soft daylight',
    options: { size: '1536x1024', filename: 'about-brand.png' }
  },
  {
    key: 'productCenter',
    desc: 'interior product showcase wall paint samples, modern minimal exhibition',
    options: { size: '1536x1024', filename: 'product-center.png' }
  },
  {
    key: 'caseResidential',
    desc: 'high-end residential living room with artistic coating wall effect',
    options: { size: '1536x1024', filename: 'case-residential.png' }
  },
  {
    key: 'caseCommercial',
    desc: 'commercial space lobby with textured artistic paint surfaces',
    options: { size: '1536x1024', filename: 'case-commercial.png' }
  },
  {
    key: 'constructionProcess',
    desc: 'professional painter applying eco-friendly artistic wall coating',
    options: { size: '1536x1024', filename: 'construction-process.png' }
  },
  {
    key: 'joinPartner',
    desc: 'business partnership handshake in premium interior design studio',
    options: { size: '1536x1024', filename: 'join-partner.png' }
  },
  {
    key: 'contactPage',
    desc: 'modern customer service desk in design brand showroom',
    options: { size: '1536x1024', filename: 'contact-page.png' }
  }
];

const videoSlots = [
  {
    key: 'brandStory',
    desc: '品牌故事主视频',
    outputFilename: 'brand-story.mp4',
    keywords: ['品牌', '焕新', 'brand', 'story', 'showroom', 'intro']
  },
  {
    key: 'caseShowcase',
    desc: '案例展示视频',
    outputFilename: 'case-showcase.mp4',
    keywords: ['案例', '效果', '展示', '空间', 'case', 'showcase', 'texture', 'style']
  },
  {
    key: 'constructionDemo',
    desc: '施工工艺演示视频',
    outputFilename: 'construction-demo.mp4',
    keywords: ['施工', '工艺', '流程', '微水泥', 'construction', 'process', 'demo']
  }
];

async function generateForWebsite() {
  const canGenerateImages = Boolean(process.env.OPENAI_API_KEY);
  const generatedImages: Array<{
    key: string;
    desc: string;
    path: string;
    url: string;
    missing?: boolean;
  }> = [];

  if (!canGenerateImages) {
    console.warn('未检测到 OPENAI_API_KEY，跳过图片生成，保留现有图片映射。');
    for (const img of imagesToGenerate) {
      const filename = 'default-art.svg';
      generatedImages.push({
        key: img.key,
        desc: img.desc,
        path: path.join(frontendImageDir, filename),
        url: `${frontendImageUrlPrefix}/${filename}`,
        missing: true
      });
    }
    return generatedImages;
  }

  const generator = new AIMediaGenerator({
    openaiApiKey: process.env.OPENAI_API_KEY,
    outputDir: frontendImageDir
  });

  for (const img of imagesToGenerate) {
    try {
      const result = await generator.generateImage(img.desc, img.options);
      console.log('生成完成:', result.path);

      generatedImages.push({
        key: img.key,
        desc: img.desc,
        path: result.path,
        url: `${frontendImageUrlPrefix}/${path.basename(result.path)}`
      });
    } catch (error) {
      const fallbackFile = 'default-art.svg';
      console.warn(`图片生成失败，已回退占位图: ${img.key}`);
      if (error instanceof Error) {
        console.warn(error.message);
      }
      generatedImages.push({
        key: img.key,
        desc: img.desc,
        path: path.join(frontendImageDir, fallbackFile),
        url: `${frontendImageUrlPrefix}/${fallbackFile}`,
        missing: true
      });
    }
  }

  return generatedImages;
}

async function publishVideosForWebsite() {
  await mkdir(frontendVideoDir, { recursive: true });
  const sourceEntries = await safeReadDir(frontendVideoSourceDir);
  const sourceVideos = sourceEntries
    .filter((name) => name.toLowerCase().endsWith('.mp4'))
    .sort((a, b) => a.localeCompare(b));
  const mappingConfig = await safeReadVideoMapping(videoMappingFilePath);
  const assignments = resolveVideoAssignments(sourceVideos, mappingConfig);

  const publishedVideos: Array<{
    key: string;
    desc: string;
    path: string;
    url: string;
    sourceFilename?: string;
    missing?: boolean;
  }> = [];

  for (const item of videoSlots) {
    const sourceFilename = assignments[item.key];
    const sourcePath = sourceFilename
      ? path.join(frontendVideoSourceDir, sourceFilename)
      : '';
    const outputPath = path.join(frontendVideoDir, item.outputFilename);
    const url = `${frontendVideoUrlPrefix}/${item.outputFilename}`;

    try {
      if (!sourceFilename) {
        throw new Error('no_source_video');
      }
      await copyFile(sourcePath, outputPath);
      console.log(`视频发布完成: ${outputPath} <= ${sourceFilename}`);
      publishedVideos.push({
        key: item.key,
        desc: item.desc,
        path: outputPath,
        url,
        sourceFilename
      });
    } catch {
      if (sourceFilename) {
        console.warn(`视频发布失败，已标记缺失: ${sourcePath}`);
      } else {
        console.warn(`未检测到可用视频源，已标记缺失: slot=${item.key}`);
      }
      publishedVideos.push({
        key: item.key,
        desc: item.desc,
        path: outputPath,
        url,
        sourceFilename,
        missing: true
      });
    }
  }

  return publishedVideos;
}

async function safeReadDir(targetDir: string) {
  try {
    return await readdir(targetDir);
  } catch {
    return [] as string[];
  }
}

async function safeStat(targetPath: string) {
  try {
    return await stat(targetPath);
  } catch {
    return null;
  }
}

async function safeReadVideoMapping(filePath: string) {
  try {
    const text = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(text) as Record<string, string>;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {} as Record<string, string>;
  }
}

async function collectLocalAssets(options: CliOptions) {
  const files: LocalAsset[] = [];
  const ignored: IgnoredAsset[] = [];
  const visited = new Set<string>();

  for (const fileArg of options.assetFiles) {
    const resolved = path.resolve(fileArg);
    const fileStat = await safeStat(resolved);
    if (!fileStat || !fileStat.isFile()) {
      ignored.push({ path: resolved, reason: 'E_PATH_NOT_FOUND' });
      continue;
    }
    const classified = classifyAsset(resolved);
    if (!classified) {
      ignored.push({ path: resolved, reason: 'E_UNSUPPORTED_FORMAT' });
      continue;
    }
    if (!visited.has(resolved)) {
      visited.add(resolved);
      files.push({ ...classified, origin: 'asset-file' });
    }
  }

  for (const dirArg of options.assetDirs) {
    const dirPath = path.resolve(dirArg);
    const dirStat = await safeStat(dirPath);
    if (!dirStat || !dirStat.isDirectory()) {
      ignored.push({ path: dirPath, reason: 'E_PATH_NOT_FOUND' });
      continue;
    }

    await walkDirectory(dirPath, options.recursive, async (filePath) => {
      const classified = classifyAsset(filePath);
      if (!classified) {
        ignored.push({ path: filePath, reason: 'E_UNSUPPORTED_FORMAT' });
        return;
      }
      if (visited.has(filePath)) {
        return;
      }
      visited.add(filePath);
      files.push({ ...classified, origin: 'asset-dir' });
    });
  }

  return {
    images: files.filter((item) => item.mediaType === 'image'),
    videos: files.filter((item) => item.mediaType === 'video'),
    ignored
  };
}

function classifyAsset(filePath: string): Omit<LocalAsset, 'origin'> | null {
  const ext = path.extname(filePath).toLowerCase();
  if (imageExtensions.has(ext)) {
    return { path: filePath, filename: path.basename(filePath), mediaType: 'image' };
  }
  if (videoExtensions.has(ext)) {
    return { path: filePath, filename: path.basename(filePath), mediaType: 'video' };
  }
  return null;
}

async function walkDirectory(
  directory: string,
  recursive: boolean,
  onFile: (filePath: string) => Promise<void>
) {
  const entries = await readdir(directory, { withFileTypes: true });
  for (const entry of entries) {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (recursive) {
        await walkDirectory(entryPath, recursive, onFile);
      }
      continue;
    }
    if (entry.isFile()) {
      await onFile(entryPath);
    }
  }
}

function resolveVideoAssignments(sourceVideos: string[], mappingConfig: Record<string, string>) {
  const remaining = [...sourceVideos];
  const assignments: Record<string, string | undefined> = {};

  // 1) Explicit mapping file has highest priority.
  for (const slot of videoSlots) {
    const mapped = mappingConfig[slot.key];
    if (!mapped) continue;
    const idx = remaining.indexOf(mapped);
    if (idx >= 0) {
      assignments[slot.key] = mapped;
      remaining.splice(idx, 1);
    }
  }

  // 2) Semantic keyword matching based on document section meaning.
  for (const slot of videoSlots) {
    if (assignments[slot.key]) continue;
    const match = remaining.find((name) => {
      const lower = name.toLowerCase();
      return slot.keywords.some((keyword) => lower.includes(keyword.toLowerCase()));
    });
    if (match) {
      assignments[slot.key] = match;
      remaining.splice(remaining.indexOf(match), 1);
    }
  }

  // 3) Fill unassigned slots with any remaining videos.
  for (const slot of videoSlots) {
    if (assignments[slot.key]) continue;
    assignments[slot.key] = remaining.shift();
  }

  return assignments;
}

function buildMediaPrompt(task: string, desc: string) {
  if (!task.trim()) return desc;
  return `${task}；${desc}`;
}

function buildImageOutput(item: (typeof imagesToGenerate)[number]) {
  const filename = item.options.filename ?? `${item.key}.png`;
  return {
    outputPath: path.join(frontendImageDir, filename),
    outputUrl: `${frontendImageUrlPrefix}/${filename}`
  };
}

function buildVideoOutput(item: (typeof videoSlots)[number]) {
  return {
    outputPath: path.join(frontendVideoDir, item.outputFilename),
    outputUrl: `${frontendVideoUrlPrefix}/${item.outputFilename}`
  };
}

function tokensFromText(input: string) {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/g, ' ')
    .split(/\s+/)
    .filter((token) => token.length > 1);
}

function pickByTokens(
  pool: LocalAsset[],
  usedPaths: Set<string>,
  tokens: string[]
) {
  return pool.find((item) => {
    if (usedPaths.has(item.path)) return false;
    const name = item.filename.toLowerCase();
    return tokens.some((token) => name.includes(token));
  });
}

function pickNextUnused(pool: LocalAsset[], usedPaths: Set<string>) {
  return pool.find((item) => !usedPaths.has(item.path));
}

function resolveImageSlotPlan(
  options: CliOptions,
  images: LocalAsset[]
) {
  const plans: SlotPlan[] = [];
  const usedPaths = new Set<string>();
  const explicitFiles = images.filter((item) => item.origin === 'asset-file');

  for (const slot of imagesToGenerate) {
    const output = buildImageOutput(slot);

    if (options.prefer === 'generated') {
      plans.push({
        key: slot.key,
        mediaType: 'image',
        assigned: true,
        sourceType: 'generated',
        reason: 'prefer-generated',
        outputPath: output.outputPath,
        outputUrl: output.outputUrl,
        provider: 'pending',
        model: 'gpt-image-1',
        prompt: buildMediaPrompt(options.task, slot.desc)
      });
      continue;
    }

    const slotTokens = [...tokensFromText(slot.key), ...tokensFromText(slot.desc)];
    let candidate = pickByTokens(explicitFiles, usedPaths, slotTokens);
    let reason = 'explicit-asset-file';
    if (!candidate) {
      candidate = pickByTokens(images, usedPaths, slotTokens);
      reason = 'semantic-match';
    }
    if (!candidate) {
      candidate = pickNextUnused(explicitFiles, usedPaths);
      reason = 'explicit-asset-file-fallback';
    }
    if (!candidate) {
      candidate = pickNextUnused(images, usedPaths);
      reason = 'remaining-local';
    }

    if (candidate) {
      usedPaths.add(candidate.path);
      plans.push({
        key: slot.key,
        mediaType: 'image',
        assigned: true,
        sourceType: 'local',
        sourcePath: candidate.path,
        reason,
        outputPath: output.outputPath,
        outputUrl: output.outputUrl
      });
      continue;
    }

    if (options.prefer === 'mixed') {
      plans.push({
        key: slot.key,
        mediaType: 'image',
        assigned: true,
        sourceType: 'generated',
        reason: 'local-insufficient-fallback-to-ai',
        outputPath: output.outputPath,
        outputUrl: output.outputUrl,
        provider: 'pending',
        model: 'gpt-image-1',
        prompt: buildMediaPrompt(options.task, slot.desc)
      });
      continue;
    }

    plans.push({
      key: slot.key,
      mediaType: 'image',
      assigned: false,
      reason: 'no-local-candidate',
      outputPath: output.outputPath,
      outputUrl: output.outputUrl,
      errorCode: 'E_SLOT_UNASSIGNED'
    });
  }

  return plans;
}

function resolveVideoSlotPlan(
  options: CliOptions,
  videos: LocalAsset[],
  mappingConfig: Record<string, string>
) {
  const plans: SlotPlan[] = [];
  const usedPaths = new Set<string>();
  const explicitFiles = videos.filter((item) => item.origin === 'asset-file');

  for (const slot of videoSlots) {
    const output = buildVideoOutput(slot);

    if (options.prefer === 'generated') {
      plans.push({
        key: slot.key,
        mediaType: 'video',
        assigned: true,
        sourceType: 'generated',
        reason: 'prefer-generated',
        outputPath: output.outputPath,
        outputUrl: output.outputUrl,
        provider: 'pending',
        model: 'pending',
        prompt: buildMediaPrompt(options.task, slot.desc)
      });
      continue;
    }

    let candidate: LocalAsset | undefined;
    let reason = 'mapping-file';

    const mappedFilename = mappingConfig[slot.key];
    if (mappedFilename) {
      candidate = videos.find(
        (item) => !usedPaths.has(item.path) && item.filename === mappedFilename
      );
    }

    if (!candidate) {
      candidate = pickByTokens(explicitFiles, usedPaths, slot.keywords);
      reason = 'explicit-asset-file';
    }
    if (!candidate) {
      candidate = pickByTokens(videos, usedPaths, slot.keywords);
      reason = 'semantic-match';
    }
    if (!candidate) {
      candidate = pickNextUnused(explicitFiles, usedPaths);
      reason = 'explicit-asset-file-fallback';
    }
    if (!candidate) {
      candidate = pickNextUnused(videos, usedPaths);
      reason = 'remaining-local';
    }

    if (candidate) {
      usedPaths.add(candidate.path);
      plans.push({
        key: slot.key,
        mediaType: 'video',
        assigned: true,
        sourceType: 'local',
        sourcePath: candidate.path,
        reason,
        outputPath: output.outputPath,
        outputUrl: output.outputUrl
      });
      continue;
    }

    if (options.prefer === 'mixed') {
      plans.push({
        key: slot.key,
        mediaType: 'video',
        assigned: true,
        sourceType: 'generated',
        reason: 'local-insufficient-fallback-to-ai',
        outputPath: output.outputPath,
        outputUrl: output.outputUrl,
        provider: 'pending',
        model: 'pending',
        prompt: buildMediaPrompt(options.task, slot.desc)
      });
      continue;
    }

    plans.push({
      key: slot.key,
      mediaType: 'video',
      assigned: false,
      reason: 'no-local-candidate',
      outputPath: output.outputPath,
      outputUrl: output.outputUrl,
      errorCode: 'E_SLOT_UNASSIGNED'
    });
  }

  return plans;
}

async function runDryMode(options: CliOptions) {
  const localAssets = await collectLocalAssets(options);
  const mappingConfig = await safeReadVideoMapping(options.mappingFile);
  const slotPlan: SlotPlan[] = [];

  if (options.mode === 'all' || options.mode === 'image') {
    slotPlan.push(...resolveImageSlotPlan(options, localAssets.images));
  }
  if (options.mode === 'all' || options.mode === 'video') {
    slotPlan.push(...resolveVideoSlotPlan(options, localAssets.videos, mappingConfig));
  }

  const unassigned = slotPlan.filter((item) => !item.assigned);
  const resultSummary = {
    totalSlots: slotPlan.length,
    assignedSlots: slotPlan.length - unassigned.length,
    localAssigned: slotPlan.filter((item) => item.sourceType === 'local').length,
    generatedAssigned: slotPlan.filter((item) => item.sourceType === 'generated').length,
    missingSlots: unassigned.length
  };

  const report = {
    task: options.task,
    mode: options.mode,
    page: options.page,
    prefer: options.prefer,
    recursive: options.recursive,
    timestamp: new Date().toISOString(),
    inputs: {
      assetFiles: options.assetFiles.map((item) => path.resolve(item)),
      assetDirs: options.assetDirs.map((item) => path.resolve(item)),
      mappingFile: path.resolve(options.mappingFile)
    },
    scanSummary: {
      imagesFound: localAssets.images.length,
      videosFound: localAssets.videos.length,
      ignoredFiles: localAssets.ignored
    },
    slotPlan,
    unassigned: unassigned.map((item) => ({
      key: item.key,
      mediaType: item.mediaType,
      errorCode: item.errorCode ?? 'E_SLOT_UNASSIGNED',
      message: item.reason
    })),
    resultSummary,
    nextAction: 'Run without --dry-run to execute copy/generation and write manifests.'
  };

  await writeFile(dryRunReportPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
  console.log(`dry-run 已完成，报告写入: ${dryRunReportPath}`);
  console.log(
    `slots=${resultSummary.totalSlots}, assigned=${resultSummary.assignedSlots}, missing=${resultSummary.missingSlots}`
  );
}

function parseBoolean(input: string | undefined, fallback: boolean) {
  if (input === undefined) return fallback;
  const normalized = input.toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  return fallback;
}

function parseMode(input: string | undefined): GenerationMode {
  if (input === 'image' || input === 'video' || input === 'all') return input;
  return 'all';
}

function parsePreference(input: string | undefined): SourcePreference {
  if (input === 'generated' || input === 'mixed' || input === 'local') return input;
  return 'local';
}

function parseCliOptions(argv: string[]): CliOptions {
  const options: CliOptions = {
    task: '',
    mode: 'all',
    page: 'all',
    assetFiles: [],
    assetDirs: [],
    recursive: true,
    prefer: 'local',
    mappingFile: videoMappingFilePath,
    dryRun: false
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const value = argv[i + 1]?.startsWith('--') ? undefined : argv[i + 1];
    if (value !== undefined) {
      i += 1;
    }

    switch (key) {
      case 'task':
        options.task = value ?? '';
        break;
      case 'mode':
        options.mode = parseMode(value);
        break;
      case 'page':
        options.page = value ?? 'all';
        break;
      case 'asset-file':
        if (value) options.assetFiles.push(value);
        break;
      case 'asset-dir':
        if (value) options.assetDirs.push(value);
        break;
      case 'recursive':
        options.recursive = parseBoolean(value, true);
        break;
      case 'prefer':
        options.prefer = parsePreference(value);
        break;
      case 'mapping-file':
        if (value) options.mappingFile = value;
        break;
      case 'dry-run':
        options.dryRun = parseBoolean(value ?? 'true', true);
        break;
      default:
        console.warn(`忽略未知参数: --${key}`);
        break;
    }
  }

  return options;
}

async function writeFrontendManifests(
  generatedImages: Array<{ key: string; desc: string; path: string; url: string; }>
  ,
  publishedVideos: Array<{ key: string; desc: string; path: string; url: string; missing?: boolean; }>
) {
  await mkdir(path.dirname(frontendImageManifestPath), { recursive: true });
  await mkdir(path.dirname(frontendMediaManifestPath), { recursive: true });

  const imageManifest = {
    generatedAt: new Date().toISOString(),
    imageDir: frontendImageDir,
    images: generatedImages
  };
  const mediaManifest = {
    generatedAt: new Date().toISOString(),
    imageDir: frontendImageDir,
    videoDir: frontendVideoDir,
    images: generatedImages,
    videos: publishedVideos
  };

  await writeFile(frontendImageManifestPath, `${JSON.stringify(imageManifest, null, 2)}\n`, 'utf8');
  await writeFile(frontendMediaManifestPath, `${JSON.stringify(mediaManifest, null, 2)}\n`, 'utf8');
  console.log('图片清单已写入:', frontendImageManifestPath);
  console.log('媒体清单已写入:', frontendMediaManifestPath);
}

async function deployWebsite() {
  const deployCommand = process.env.DEPLOY_COMMAND ?? 'npm run deploy';
  console.log(`开始部署: ${deployCommand}`);
  const { stdout, stderr } = await run(deployCommand, { shell: true });

  if (stdout) {
    console.log(stdout.trim());
  }

  if (stderr) {
    console.error(stderr.trim());
  }
}

async function main() {
  const options = parseCliOptions(process.argv.slice(2));
  if (options.dryRun) {
    await runDryMode(options);
    return;
  }

  const generatedImages = await generateForWebsite();
  const publishedVideos = await publishVideosForWebsite();
  await writeFrontendManifests(generatedImages, publishedVideos);

  // 默认自动部署，可通过 AUTO_DEPLOY=false 临时关闭。
  if ((process.env.AUTO_DEPLOY ?? 'true').toLowerCase() === 'false') {
    console.log('已跳过自动部署（AUTO_DEPLOY=false）。');
    return;
  }

  await deployWebsite();
}

main().catch((error) => {
  console.error('流程执行失败:', error);
  process.exitCode = 1;
});

function normalizeUrlPrefix(input: string) {
  const noTrailingSlash = input.replace(/\/+$/g, '');
  return noTrailingSlash.startsWith('/') ? noTrailingSlash : `/${noTrailingSlash}`;
}
