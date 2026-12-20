# BLACK RELAY // 黑中继

一个不需要构建、没有任何外部资源依赖的 2D 等距战术小游戏原型。第 7 舰队第 3 特遣队进入新港市北岸中枢，在十二回合内肃清灰烬阵线、夺回三处城市节点。城市战场为 22×14 格，另有 24×14 的潮汐港区模板可复用。你要同时管理射界、弹匣、备弹、士气与小队编制，而不是只点“攻击”。

![BLACK RELAY 城市战场](docs/city-map.png)

## 运行

```bash
cd C:\dhswork\black-relay
npm start
```

打开终端输出的地址（默认 <http://127.0.0.1:4173>）。直接双击 `index.html` 通常也能显示，但本地服务器更接近真实加载环境。

```bash
npm test
```

## 操作

- 鼠标拖动地图平移，滚轮缩放，点击 `FIT` 按钮复位视野。
- 点击编队卡或地图上的己方小队选择单位。
- 开始行动后先播放战前简报：`Enter` / `Space` 或“继续”推进，`Esc` 跳过；简报结束后进入战场。
- 点击任意单位（包括敌军）会在地图旁弹出单位速览；点击编队卡或地图上的己方单位会同时选中并打开右侧完整档案，点击空白处或按 `Esc` 关闭速览。右键点击地图单位可只侦察、不打断当前行动模式。
- 右侧 `CITY CONTROL` 常驻显示三处城市节点；小队移动到节点相邻格后，节点卡会出现 `CAPTURE 1AP`，也可在完整档案中占领。
- `M` 移动、`F` 攻击、`E` 技能，再点击目标格 / 目标单位执行。
- `R` 为选中小队换弹：消耗 1 AP，从当前弹种的备弹中补满弹匣。
- 移动、攻击、技能、换弹各消耗 1 行动点；每回合 2 点。
- 选中单位后可在右侧档案里切换 **射击模式** 与 **弹种**、执行换弹，或下达 **警戒射击** / **据守**。警戒与据守都会结束本次激活。
- `Space` 结束回合，`1` / `2` / `3` / `4` 快速选择小队，`H` 或 `?` 查看帮助，`Esc` 取消侦察/行动模式或关闭浮层。重新部署使用界面按钮。
- 右上角可切换声音。首次开始行动后音频才会解锁，设置会保存在本地。

## 战场规则

- **凯恩 / 队长·步枪手**：M4A1 卡宾枪，单发稳定，三连发近距离爆发；火控标记使友军对该目标命中 +15、伤害 +2。
- **罗克 / 机枪手**：M249 班用机枪，弹匣最大、可长点射；压制射击一次打 10 发，压制目标及其相邻敌军 2 回合。
- **哈罗 / 精确射手**：M14 EBR，射程与穿透最高；定点狙杀消耗 1 发，本次命中 +12、伤害 +3、穿透 +2，冷却 3 回合。
- **诺克斯 / 轻装甲火力组长**：BADGER 4×4 轻装甲平台，M242 25mm 机炮与压制弹幕。装甲 4、移动 3，主炮射程 9；可切换高爆 / 穿甲弹链，用 5 发弹幕压制目标格及相邻敌军 2 回合。
- **灰烬阵线**：步枪手、破门手、机枪手、精确射手与现场指挥组成城市武装。机枪手负责压制，破门手贴脸突击，精确射手占据楼顶。
- 高架连廊提供命中加成，建筑与高架边缘提供掩体；街道、广场、建筑、高架、路障与排风井构成城市视线。视线会被建筑、高架和排风井遮挡。
- 十二回合内消灭全部敌军即胜利；四支小队全部损失或回合耗尽即失败。

## 第一关 // 灰黎明

- 任务文件为 `src/content/mission01.js`，代号 `OP-051 // GREY DAWN`。`index.html` 通过 `src/app.js` 载入城市关卡；旧 `level01.js` 仅保留给旧规则测试与兼容。
- 出场编队：H-01 阿尔法、H-02 布拉沃、H-03 查理、H-04 德尔塔。每支小队在档案中有编制人数、队长、士气与独立弹药状态。
- 剧情系统由 `Hud.showStory()` 驱动，使用 `dialogue[]` 中的 `speaker / role / side / unitType / portrait / text` 数据；默认支持 Overwatch、四名队长与敌方指挥的本地识别像。

## 地图模板

地图是可复用的内容层：模板只负责地形、道具、可走性与推荐锚点；阵营、剧情、目标和胜负条件留在任务文件里。

- **CITY CORE / 北岸市政核心**：22×14 城市关。八组建筑块高低错落，中央市政广场有纪念碑，北门楼顶有停机坪，东侧交易所挂霓虹招牌，南侧道路设检查站；另有高架连廊、公园、后巷、排风井、废墟、车辆和屋顶设备。
- **TIDELINE / 潮汐港区**：24×14 港区模板。四座仓库抬高，潮汐运河切开南侧码头，由两座便桥连通；集装箱堆场、吊机、检查站和屋顶设备提供另一套突破路线。
- 两套模板都返回 `{ template, map, deploy, deviceSlots, hostileSlots }`，任务只需替换剧情、敌军编制和占领目标即可复用。
- 新模板放在 `src/content/maps/`，用 `MapSurface` 绘制地形/道具，再在 `src/content/maps/index.js` 注册；结构约束由 `tests/maps.test.js` 验证：尺寸、部署点、敌军点、节点相邻格必须连通。

```js
const surface = new MapSurface(22, 14, 'street', { weather: 'rain', labels });
surface.rect(3, 1, 4, 3, 'building', { elevation: 4 });
surface.prop(10, 6, 'monument');
surface.device(11, 3, 'surveillance');
const template = {
  id: 'city-core',
  name: '北岸市政核心',
  englishName: 'NORTHBANK CIVIC CORE',
  theme: 'city',
};
return {
  template,
  map: surface.finish(template),
  deploy,
  deviceSlots,
  hostileSlots,
};
```

## 城市节点

- **NODE-01 监控阵列**：占领后全队射击命中 +8。
- **NODE-02 无人机坞**：占领后每回合标记一名暴露敌军 1 回合。
- **NODE-03 城市广播塔**：占领时全队士气 +12，此后每回合额外恢复 3 士气。
- 占领需要小队位于节点相邻格、节点未被占领、且相邻格没有敌军；消耗 1 AP。节点被敌军贴住时显示 `CONTESTED`。
- 三处节点全部占领会完成次要目标 `夺取三处城市节点`。节点状态、占领按钮与效果说明在右侧常驻城市控制栏中。

## 交战系统

- **武器与弹种**：每把武器有独立的射程、最佳射程、伤害、命中、穿透、暴击与压制属性。标准弹 / 穿甲弹拥有独立弹匣与备弹；切换弹种不会自动补弹。
- **弹药**：弹匣打空后不能攻击或警戒，必须换弹。三连发消耗 3 发，压制射击消耗 10 发，定点狙杀消耗 1 发；命中与未命中都会消耗弹药。
- **射程与精度**：基础命中减去闪避、掩体、射程衰减、压制与士气惩罚，再叠加高地、标记和集群。超过最佳射程后每格 −3 命中，最多 −12。
- **护甲与穿透**：伤害先扣除有效护甲；穿透值会降低目标护甲，但任何命中至少造成 1 点伤害。
- **压制**：带压制属性的武器命中后，目标获得 2 回合压制：命中 −15，不能进入警戒射击。
- **士气**：稳定 ≥ 50，动摇 25–49（命中 −10），崩溃 < 25（命中 −20，且无法警戒）。受伤、被压制与队友阵亡会降低士气；在掩体后、远离敌人或靠近队长时，回合开始会恢复士气。
- **警戒射击**：1 AP，立即结束激活。敌军在其射程内移动后触发一次反应射击，反应命中 −15，不消耗行动点。
- **据守**：1 AP，立即结束激活。获得 +15 掩体直到下个玩家回合。
- **敌方档案**：右键或点击敌军可查看其武器、护甲、闪避、技能与状态，不需要先选中己方单位；己方档案额外显示弹匣、备弹、射击模式、士气与换弹按钮。

## 头像系统

- 每支小队在 HUD 里有三层头像：编队标题右侧的快速选择条、右侧完整档案，以及单击单位浮层里的战地肖像。三处共用 `src/content/portraits.js` 的同一份名册。
- H-01 凯恩使用随包提供的战地肖像 `assets/portraits/vale-kane.jpg`；H-02 罗克、H-03 哈罗与 H-04 诺克斯使用同风格的 `rook.svg` / `harrow.svg` / `badger.svg` 识别像。没有录入头像的单位会退回编号占位框，不会破图。
- 新增头像：把图片放到 `assets/portraits/`，在 `PORTRAITS` 中按 `unit.type.id` 增加 `src / alt / focal / index / status / note`。`focal` 控制裁切位置，`status` 显示为 `VERIFIED` 或 `MASKED` 档案章。
- 头像走本地静态资源，不请求 CDN；所有档案信息仍然是 HUD 从战斗状态实时读取，不使用图片内嵌文字。

## 图标系统

- `src/content/icons.js` 提供 `FIELD MARKS / VOL.1`：10 个 32×32 的实心几何模板标记，使用负形切口与少量标尺，不再使用细线描边。
- 打开 <http://127.0.0.1:4173/icons.html> 查看完整目录；点击任一标记会把调用代码复制到剪贴板。
- 调用方式：`icon('strike')`，可选第二个参数追加类名：`icon('strike', 'button-mark')`。`hydrateIcons(root)` 会填充静态 HTML 里的 `[data-icon]`。
- 10 个核心标记：`command` / `strike` / `armor` / `optics` / `relay` / `barrage` / `reload` / `verify` / `navigate` / `cancel`。`ICON_LIBRARY` 还导出编号、英文名、中文名与全部别名；未知名称回退 `optics`。
- 旧调用名保留为别名，例如 `attack → strike`、`suppress → barrage`、`check → verify`、`squad → command`，所以战斗单位数据和 HUD 不需要逐处改字符串。
- `audio`、`zoom_in`、`zoom_out` 是目录外的辅助标记；`audio_off` 是扬声器的关闭变体。它们沿用同一套实心几何语言，但不会改变 10 个核心标记的编号。
- `ROLE MARKS / VOL.1` 是独立的兵种识别层：`ROLE_LIBRARY` / `roleIcon()` / `roleMeta()` / `roleForUnit()`，8 个 32×32 兵种标记覆盖 `assault`、`support`、`recon`、`armor`、`brood`、`spitter`、`spawn`、`beacon`。
- 打开 <http://127.0.0.1:4173/roles.html> 查看兵种目录；每个兵种卡会显示阵营、编制、别名与调用签名，点击复制。兵种标记使用 `role-*` 命名空间，不与 `FIELD MARKS` 的 `data-mark` 混用。
- HUD 的编队卡、快速行动条、右侧档案与悬浮速览统一通过 `roleForUnit(unit)` 取兵种标记，单位数据缺失时按 `assault → brood → assault` 回退。

## 结构

```text
index.html                 静态外壳与三个浮层
icons.html                 FIELD MARKS 图标目录页
roles.html                 ROLE MARKS 兵种图标目录页
assets/portraits/          随包头像与识别像
src/main.js                启动入口
src/app.js                 输入、镜头、回合编排、视觉反馈
src/audio/audio.js         Web Audio 程序化音效
src/content/level01.js     关卡、阵营、单位与地图数据
src/content/mission01.js   城市第一关、敌方编制、剧情与节点
src/content/maps/          可复用的城市/港区地图模板
src/content/portraits.js   头像名册与 HTML 渲染
src/content/icons.js       FIELD MARKS / ROLE MARKS 图标语言与别名
src/core/grid.js           网格与寻路
src/core/rules.js          命中、伤害、掩体、视线
src/core/rng.js            可复现随机数
src/game/unit.js           单位工厂
src/game/battle.js         战斗状态机与敌方 AI
src/render/renderer.js     等距投影、绘制、镜头
src/render/fx.js           粒子与浮动文字
src/ui/hud.js              面板、编队、日志、浮层
src/styles/main.css        全部视觉样式
tests/                     规则、战斗、头像与图标测试
```

## 设计约束

- 只使用 HTML / CSS / 原生 ES 模块，无构建步骤、无外部字体、音频或 CDN 请求；随包图片只从本地 `assets/` 读取。
- 世界坐标只存在于 renderer；游戏逻辑全部在网格坐标中完成。
- 所有颜色、状态文字与单位轮廓都不只依赖颜色区分。
- 支持键盘操作、清晰的焦点样式与 `prefers-reduced-motion`。
