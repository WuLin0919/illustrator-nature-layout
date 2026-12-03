# Nature 排版规则

依据 Nature 官方指南整理，核对日期 2026-11-17。指定期刊时重新核对其官方作者指南；主图、Extended Data、不同文章类型不能混用要求。

## 规范与默认值

| 项目 | Nature 主刊参考 | 执行策略 |
|---|---|---|
| 宽度 | 单栏 89 mm、双栏 183 mm | 未指定时双栏 |
| 高度 | 当前 figure guide 建议最高 170 mm，为图注留位置 | 不把整页深度 247 mm 当作默认图高 |
| 普通文字 | Arial/Helvetica；最终尺寸 5–7 pt | 目标 6–7 pt，保留文字可编辑 |
| 子图编号 | 8 pt、粗体、正体、小写 a、b、c | 左上角、独立可编辑图层；编号基线对齐 |
| 线条 | 主刊 final-submission 指导范围 0.25–1 pt | 新增普通线条默认 0.5 pt；保留有意义的差异 |
| 色彩 | RGB 推荐 | 不擅自改变原图类别、强度及方向含义 |
| 导出 | 可编辑矢量 PDF/EPS；文字不转曲、尽可能嵌入字体 | AI 主文件、PDF、SVG；PNG 用于检查 |
| 位图 | 原始摄影图最低 300 ppi；导出指引建议至少 450 ppi | 检查最终占位有效 ppi；600 ppi 预览不会改善低分辨率素材 |

间距 3 mm、外留白 2 mm、600 ppi 检查 PNG 是本 skill 的设计默认值，不是 Nature 强制条文。Nature branded journals 的另一本官方指南列出 88/180 mm 等尺寸，应以具体期刊、内容类型和最新要求为准。

## 排版判断

- 按科学证据顺序组织面板；指定顺序优先，缺省按文件名自然排序，不能以重命名改变数据对应关系。
- 同类比较图保持相近绘图区尺寸；机制图、热图和信息密集面板可更大，不一律等分。
- 默认保留源 SVG 画布边界。viewBox 含明显无用空白时，查看素材后选择可见内容边界；可见边界不总能正确代表嵌套剪切蒙版，必须预览。
- 子图不拉伸；面板整体缩放与字号独立统一是不同操作，通用执行脚本只保证前者和新编号。
- 先通过布局保证字号，再在有可靠对象识别依据时修改可编辑文字；不存在通用安全的全图字体替换。
- 不增加整图大标题、长图注、阴影、装饰性边框。保持必要标签、数据点、线条和图例。
- 按用户提供的信息检查比例尺、样本量、统计说明，但不要自行补造。
- 如需重新着色，要先确认类别映射，保留跨图一致性，检查色觉辨识和灰度辨识；不把“Nature 风格”等同某个固定调色板。

## 交付前检查

按最终物理尺寸检查整图，放大检查矢量细节；对照每一张原图检查符号、数据、坐标、误差线、比例尺及图例是否完整。验证 AI 可重新打开、PDF/SVG 外观与 PNG 一致。不能仅检查文件存在。

`layout-report.json` 为自动检查结果；助手应另写 `qa-summary.md`，包括最终尺寸、面板顺序、已进行的视觉与重新打开检查、源文件限制、未解决的问题。不要将导出的矢量文件简单标为“600 dpi”。

## 官方来源

- https://research-figure-guide.nature.com/figures/building-and-exporting-figure-panels/ — 尺寸、排布、文字。
- https://research-figure-guide.nature.com/figures/preparing-figures-our-specifications/ — 编号、字体、可编辑性、色彩和输出。
- https://www.nature.com/nature/for-authors/final-submission — 最终稿线宽等要求。
- https://www.nature.com/documents/NRJs-guide-to-preparing-final-artwork.pdf — Nature branded journals 的另行尺寸与内容类型规则。
