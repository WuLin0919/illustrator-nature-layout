# Illustrator 自动化

## 执行

Windows 上使用 PowerShell 7、已安装并能正常启动的 Adobe Illustrator，以及注册的 `Illustrator.Application` COM 接口。不依赖 Python、插件或第三方包。首次授权、缺失字体、恢复文档等弹窗可能需要处理。

```powershell
& '<skill目录>/scripts/Invoke-IllustratorLayout.ps1' -ConfigPath '<项目目录>/layout.json' -ValidateOnly
& '<skill目录>/scripts/Invoke-IllustratorLayout.ps1' -ConfigPath '<项目目录>/layout.json' -TimeoutSeconds 240
```

路径均通过参数传递，不拼接为 shell 源码。配置的相对路径以 JSON 文件所在目录为基准。`outputDir` 必须尚不存在；用新目录执行每次修订。`-ValidateOnly` 不启动 Illustrator、不写输出目录。

## 配置示例

```json
{
  "outputDir": "output/figure-1-v1",
  "name": "Figure1",
  "widthMm": 183,
  "heightMm": 95,
  "panels": [
    {"file": "input/panel-a.svg", "label": "a", "xMm": 2, "yMm": 2, "widthMm": 86, "heightMm": 90},
    {"file": "input/panel-b.svg", "label": "b", "xMm": 95, "yMm": 2, "widthMm": 86, "heightMm": 90}
  ]
}
```

矩形单位为毫米，原点是输出画布左上角，含顶部 4 mm 编号区。面板在剩余区域内等比缩放并居中。配置必须是已经根据素材和科学顺序作出的布局决策；脚本不替代这一判断。

| 字段 | 默认值/行为 |
|---|---|
| `widthMm`, `heightMm` | 必填，画布物理尺寸；默认 A4 工作稿，用户明确指定的期刊尺寸优先 |
| `outputDir` | 必填、新目录，保护原始素材和之前结果 |
| `name` | 默认 `Figure`，仅 ASCII 字母、数字、下划线、连字符 |
| `panels` | 按最终编号顺序列出；必填 file、label、xMm、yMm、widthMm、heightMm |
| `panels[].bounds` | `artboard`（默认）或 `visible`；artboard 保留原 SVG 视口并使用剪切组，visible 按 Illustrator 可见边界适配 |
| `panels[].existingLabels` | `reject`（默认）、`remove-exact`、`keep`；只检查独立文本框中单个 a–z 字母，可能误判科学标签，必须看源图 |
| `panels[].label` | 单个小写字母，不重复；keep 时设置为原图已存在编号，报告中核对是否匹配 |
| `previewPpi` | 默认 600，允许 72–1200，仅影响检查 PNG |

`existingLabels: remove-exact` 仅在已视觉确认检测到的所有独立单字母文本框都是旧编号时使用。`keep` 保留原编号、不加新编号；助手必须核实其位置、样式和顺序。已转曲旧编号无法自动检测，需在 AI 中按可靠对象位置人工式编辑或保留并报告。不能声称所有重复编号都能自动解决。

完整 A4 四图配置见 `examples/layout-a4.json`。图例调整、紧凑排版及 A4 母版后的无白边导出见 [高级排版说明](layout-workflow.md)，需生成任务级 JSX，不是基础 runner 的自动功能。

## 实现与输出

主脚本验证布局、路径及输出目录，生成包含配置的 `run-layout.jsx`，在独立 PowerShell job 中通过 COM 执行它。JSX 在 Illustrator 内打开每个 SVG，把顶层对象复制到独立分组，保留矢量；只有本次文档会被关闭。导出 AI/PDF/SVG/PNG，写带执行阶段的 `layout-report.json`，并重新打开 AI 检查画板和面板图层数量。报告记录字体前后清单、缩放后字号、位图/外链数量、疑似编号和警告。

Illustrator 30 的跨文档复制必须先以目标图层为目标，再移入分组；直接复制到另一文档的 GroupItem 会返回 PARM。复制前在源文档活动时记录几何边界，在目标文档活动时校正副本坐标，避免不同文档原点造成裁切错位。SVG 导出仅包含已使用字形，避免默认嵌入全部字形造成大文件和长耗时。

已在 Windows / Illustrator 2026 30.0.0 上用含形状和可编辑文字的合成 SVG 验证四种输出；重新打开 AI/PDF/SVG 后各有预期文字框，三种文件的 Illustrator 检查预览一致。此验证不覆盖任意字体、复杂滤镜或嵌套蒙版；实际科研素材仍需逐图验收。

通用审计不可靠地估算任意 SVG 嵌入位图的有效 ppi，也不证明没有转曲文字、滤镜变化或剪切问题；这些必须通过源文件检查和实际预览完成。字体替换可在导入时发生，不能只凭导入后的字体清单判定“无缺失字体”。字体嵌入受格式、字体授权与 Illustrator 行为影响，应核查实际 PDF。

超时仅停止等待和调用进程，不强杀 Illustrator；不保证取消已发送的操作。不要立刻重试。检查 `execution-status.json`、`layout-report.json`、`com-result.txt` 和 Illustrator 状态，判断有无仍在运行的任务或模态对话框。失败结果可留在专用目录供诊断，不当作完整交付。macOS 没有该 PowerShell COM runner，可用 AppleScript 调用已生成 JSX，但必须单独测试，不能宣称此 Windows helper 已跨平台验证。

Adobe 官方入口：https://developer.adobe.com/illustrator/ ；脚本运行说明：https://helpx.adobe.com/illustrator/desktop/automate-visualize-data/automate-actions/install-and-run-scripts.html 。对象模型细节以本机版本和 Adobe 脚本参考为准。
