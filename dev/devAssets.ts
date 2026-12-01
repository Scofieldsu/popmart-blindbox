import { defaultResolve, type AssetResolver } from '../src/cards/assets';

/** 设计稿里 AI 生成的照片（第 7 阶段出正式 WebP 之前只有这 12 张） */
const PROTOTYPES = import.meta.glob<string>('../docs/superpowers/specs/2026-11-30-mengzhua-prototypes/*.jpg', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** 内容路径 → 设计稿文件名 */
const DEV_FIXTURES: Record<string, string> = {
  'assets/content/cat/orange/01.webp': 'card-orange-loaf',
  'assets/content/cat/orange/02.webp': 'card-orange-tilt',
  'assets/content/cat/orange/03.webp': 'card-orange-paw',
  'assets/content/cat/orange/04.webp': 'card-orange-stretch',
  'assets/content/cat/orange/05.webp': 'card-orange-fishhug',
  'assets/content/cat/orange/06.webp': 'card-orange-yarn',
  'assets/content/cat/orange/07.webp': 'card-orange-sunbath',
  'assets/content/cat/orange/08.webp': 'card-orange-bellyup',
  'assets/content/cat/orange/sp.webp': 'card-orange-king-hidden',
  'assets/content/cat/orange/fur.webp': 'fur-orange',
  'assets/content/cat/ragdoll/01.webp': 'card-ragdoll-box',
  'assets/content/cat/british/01.webp': 'card-british-lookup',
};

const byName = new Map(Object.entries(PROTOTYPES).map(([file, url]) => [file.slice(file.lastIndexOf('/') + 1, -'.jpg'.length), url]));

/** 开发画廊用：有设计稿照片的内容路径换成设计稿，其他照常解析（加载失败后画占位） */
export const devResolve: AssetResolver = path => {
  const name = DEV_FIXTURES[path];
  return (name && byName.get(name)) || defaultResolve(path);
};
