# 漫游临川一中 · Linchuan Campus

> 从南门再走一次，去教室，去操场，给那年的自己留一封信。

**[在线体验](https://zwxll.github.io/Linchuan-Campus/)** · [打开校园地图](https://zwxll.github.io/Linchuan-Campus/?map) · [从南门出发](https://zwxll.github.io/Linchuan-Campus/?spot=GATE&walk)

以江西省临川第一中学上顿渡校区为原型的个人三维作品。建筑与室内布局根据照片和地图估算，非学校官方地图。

[![上顿渡校区全景](docs/images/ui-clean-1440.jpg)](https://zwxll.github.io/Linchuan-Campus/)

## 回到校园

| [校园地图](docs/images/atlas.jpg) | [阶梯教室](docs/images/hall-entry.jpg) |
| :---: | :---: |
| ![地图和可进入地点](docs/images/atlas.jpg) | ![若士楼中庭](docs/images/hall-entry.jpg) |
| ![风雨操场](docs/images/ui-gym.jpg) | ![食堂一层](docs/images/ui-dining.jpg) |
| 风雨操场 | 食堂一层 |

按 **M** 打开地图，在「可进入」中选择高三 9 班、阶梯教室、风雨操场或食堂。也可以切换到巡游，跟着镜头看一遍校园。首次加载需要下载约 3.3 MB 的模型，建议使用支持 WebGL 2 的现代浏览器。

| 操作 | 快捷键 |
| --- | --- |
| 移动、加速 | WASD、Shift |
| 俯瞰升降 | E 上升，Q 下降 |
| 切换人称、看正面 | V、C |
| 跳跃或奶娃飞行、骑车 | 空格、X |
| 截图、隐藏界面、释放鼠标 | K、H、Esc |

手机端可点击右上角横屏按钮切换横屏（横屏下也可点全屏按钮沉浸浏览），左手拖动摇杆，右手滑动环顾。

## 毕业留言板

![南门的两块毕业留言板](docs/images/ui-arrowsnight.jpg)

地图搜索「毕业留言板」，走到金色箭头下按 **E** 或点提示。选择 10 届至 27 届，写下你的校园记忆。点击信封可拆阅留言。

同一浏览器最多保留 3 条留言，匿名和署名共用额度。在「我的留言」中拆信，确认删除后可补写。管理凭据只保存在当前浏览器中，清除站点数据或换设备后无法找回。旧版共享留言没有归属凭据，仅支持阅读。

**留言公开可读。** 匿名只省略本人姓名，届数、班级、班主任、正文和日期仍会公开。请尊重他人隐私，勿发布联系方式或敏感信息。

## 开发与部署

网页用 Three.js 渲染。仓库包含前端源码、压缩 GLB、平面数据和行走范围。GitHub Pages 从 main 分支的 /docs 目录发布。

```sh
cd outdoor
npm ci
node build.cjs --pages
python -m http.server 8080 --directory ../docs
```

打开 http://localhost:8080/ 预览。网页使用 Supabase 共享留言，**本地运行网页版也会连接配置中的数据库**。自行部署请先在自己的 Supabase 项目按文件名顺序运行 [迁移脚本](supabase/migrations)，已运行过的脚本请跳过，再把 outdoor/public-api.json 换成自己的 REST 函数地址（/rest/v1/rpc/linchuan_board）和可发布密钥。不要把管理密钥放入网页。访客可读取、新增和删除本浏览器的留言，维护者可在 Supabase 后台管理不当内容。

原始模型压缩在 docs/campus.bin。要生成离线单文件，先在 outdoor 目录执行以下命令。直接打开离线 HTML 时，留言仅保存在当前浏览器。

```sh
node -e "const fs=require('node:fs');fs.writeFileSync('../build/outdoor/Linchuan_outdoor.glb',require('node:zlib').gunzipSync(fs.readFileSync('../docs/campus.bin')))"
npm run build
```

地图参考 [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)、Esri / Vantor。漫游交互参考 [swjtu-3d](https://github.com/mukiiiina/swjtu-3d)。
