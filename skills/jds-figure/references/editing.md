# 画板、素材与脚本

工程路径均相对于 .jds-figure/。project.json 登记素材及来源，canvas.json 保存布局、选区、协作偏好与反馈，figures/ 保存当前画板，history/ 保存按画板递增的版本，proposals/ 记录选稿。对 assets/ 内容寻址文件只读，更新时重新导入。直接编写源代码及 JSON 后通过 CLI 提交，避免并发覆盖。

inventory.json 保存最近一次目录索引，planning.json 与 plans/ 分别保存当前规划和版本快照。画板的 figureId 关联规划图件，startPlan 记录首次提交时的规划版本，records/ 按画板保存检查、核对和导出记录。详见[规划与协作](planning.md)。

```json
{"id":"setup","title":"Setup","kind":"artboard","width":900,"height":500,"printWidthMm":183,"background":"#ffffff","layers":[
  {"id":"cell","kind":"shape","shape":"rect","x":45,"y":60,"width":160,"height":125,"fill":"#e3ecea","stroke":"#204452","strokeWidth":1.5},
  {"id":"label","kind":"text","text":"Sample","x":56,"y":95,"fontFamily":"Arial","fontSize":12,"fontWeight":400,"color":"#14242b"},
  {"id":"leader","kind":"connector","fromLayerId":"cell","x2":300,"y2":90,"arrowEnd":true}
]}
```

`edit` 读取 `[{"id":"label","set":{"x":70}},{"add":{"id":"new","kind":"text","text":"b","x":4,"y":4}}]`。删除用 `{"id":"new","remove":true}`。对象共享 groupId 和 groupName 即组成语义组。shape 的 pathCommands 是单位包围盒中的 M/L/C/Q/Z。复杂片段使用 kind=svg 和 svg 字符串（含 viewBox 的完整静态 SVG），或导入矢量资产。资产引用用 kind=image、assetId 和 x/y/width/height。原图像素框 crop 需要 naturalWidth 和 naturalHeight。保留原始观测，不能以去底、修补或生成填充改动科研证据。

## 独立生成代码

JS 单文件模块导出 `export default function({rows,brief,variant,board}){return {...board,layers:[]}}`，rows 为含表头的二维数组。见 ../templates/charts.mjs。仅在核验过源码后显式运行 redraw。对 Python 或 R，用宿主可用的解释器运行原脚本，保留原数据，生成新画板 JSON 或带稳定 ID 的静态 SVG，文字保持可选取。用新数据替换目标系列并保留未变 ID。先查看人工 edits 和锁定项。不要执行来历不明的代码。

## 三维与混合合成

`kind=scene` 的 module 或 model 指向已导入的 mjs 或 GLB。模块在隔离的无网络页面执行。参照 ../templates/section.mjs，在默认导出函数中使用传入的 THREE、scene、camera、params、textures 和 anchors。纹理是按名称解析的 data URL，异步材质需等待加载。相机参数 azimuth、elevation、distance、target、fov 和灯光 intensity 随对象保存。设置 renderWidth 匹配印刷所需像素。以 `anchors.front=[x,y,z]` 或 Object3D 注册空间锚点，给 connector 设置 `"anchor":{"scene":"holder","name":"front"}` 绑定起点。对文字同样可用，dx、dy 是偏移量。无 WebGL 时先尝试软件渲染，再保留最近一次有效结果并报告。检查角度变化后的遮挡和引线。

## 可选图像服务

优先使用宿主原生工具并用 `asset --file result.png --ai --model NAME --prompt "…"` 记录返回值。独立服务使用进程环境 JDS_IMAGE_PROVIDER（openai-images、volcengine-seedream、gemini-image）、JDS_IMAGE_MODEL、JDS_IMAGE_URL 和 JDS_IMAGE_KEY。切勿把密钥写入工程。`generate --prompt "…" --ratio 1:1 --refs assets/….png,cache/….png --mask assets/….png --transparent` 按 context 中的能力表选择参数。蒙版和透明仅在支持的模型上启用。预览、选区、三维结果均可作为输入。记录费用字段为空表示未知。请求无自动重试，失败或中断先核账，用户明确重试才用新的 --request。未配置服务时继续用代码、三维或用户素材。
