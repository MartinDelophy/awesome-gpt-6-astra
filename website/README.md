# Astra 社区作品集官网

[打开 GitHub Pages 作品集](https://martindelophy.github.io/awesome-gpt-6-astra/) · [查看发布记录](https://github.com/MartinDelophy/awesome-gpt-6-astra/actions/workflows/pages.yml)

## 官网如何更新

[发布工作流](../.github/workflows/pages.yml) 在 `main` 分支上的中英文 README、`assets/screenshots/`、`website/` 或工作流本身更新时自动运行。也可以在 GitHub Actions 里选择 **Publish GitHub Pages**，从 `main` 手动发布。仓库的 Pages 发布源需选择 GitHub Actions。

- [英文目录](../README.md) 决定作品顺序、分类、试玩地址和资料链接。[中文目录](../README.zh-CN.md) 提供中文标题、介绍和分类名称。构建时优先按试玩地址匹配译文，缺少译文时显示英文。
- [构建脚本](scripts/prepare-pages.mjs) 把目录写入 `dist/client/data/catalog.json`，同时生成同版备用目录。仓库中的封面随站点发布，外部 HTTPS 封面保留原链接。图片加载失败时仍可打开作品。
- 页面首次打开时读取静态目录，在前台每 5 分钟复查一次。切回页面时，若距离上次请求已超过 1 分钟，也会检查。请求失败时优先保留最近可用的目录。
- Pages 项目路径为 `/awesome-gpt-6-astra/`。构建产物使用相对路径，部署无需自定义域名、DNS 记录或独立 API 服务。

## 本地验证 GitHub Pages

在仓库根目录执行以下命令。工作流使用 Node.js 24。

```sh
cd website
npm ci
npm test
npm run build:pages
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist/client
```

打开 [本地静态站](http://127.0.0.1:8080/) 检查搜索、详情和预览。构建会验证前端资源路径、目录完整性、译文和站内图片。工作流只上传 `dist/client` 目录。

## 可选的服务端版本

`npm run dev` 启动带 Node API 的开发服务。此模式从 GitHub 读取英文 README，`/api/catalog` 缓存最近一次成功的结果，`/api/preview` 按[预览规则](server/previews.README.md)选择封面。冷启动时可使用 `public/data/catalog-fallback.json`。

`npm run build` 保留原有 Vercel 与 Sites 构建流程，`npm run test:sites` 验证 Sites 打包结果。GitHub Pages 使用独立的 `build:pages` 命令。
