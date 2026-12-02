// 生产包截图测试（npm run test:visual:preview）：连开发页一起 vite build 到 dist-dev/，再对 vite preview 跑全部截图测试。
// 后面的参数原样交给 playwright，比如只跑一个文件：npm run test:visual:preview -- tests/visual/app.spec.ts
import { spawnSync } from 'node:child_process';

function run(args, env) {
  // Windows 上 npx 是 npx.cmd，要经过 shell；拼成一条命令，带空格的参数加引号
  const command = ['npx', ...args].map(a => (/\s/.test(a) ? `"${a}"` : a)).join(' ');
  const r = spawnSync(command, { stdio: 'inherit', shell: true, env: { ...process.env, ...env } });
  if (r.status !== 0) process.exit(r.status ?? 1);
}

run(['vite', 'build'], { MZ_BUILD_DEV_PAGES: '1' });
run(['playwright', 'test', ...process.argv.slice(2)], { MZ_VISUAL_PREVIEW: '1' });
