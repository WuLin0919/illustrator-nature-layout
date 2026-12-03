# Illustrator Nature Layout

使用 Codex 与 Adobe Illustrator，将已有 SVG 科研子图组装为可编辑复合图。

本项目包含可安装的 Codex skill、Windows PowerShell / ExtendScript 执行脚本、合成示例与配置检查。主要工作流为：盘点素材 → 规划布局 → Illustrator 执行 → 检查预览 → 导出。

## 功能与范围

- 核心脚本按毫米坐标导入、分组、等比缩放和编号，导出 AI、PDF、SVG、PNG。
- 默认工作稿使用 A4；四个子图优先紧凑 2×2，目标间距约 3 mm；用户指定的布局和期刊尺寸优先。
- skill 指导 Codex 处理图例内置与去重、行距、白底遮挡、A4 母版与无白边导出。
- **通用 runner 不会自动完成图例语义识别、字号重排、内容裁边或任意 SVG 修复。** 这些高级步骤由 Codex 根据素材生成或调整任务级 JSX，并完成视觉检查，见 [高级排版说明](references/layout-workflow.md)。
- 保留原始数据和源文件；不把位图放大当作真实分辨率提高，不将转曲文字冒充可编辑文字。

## 环境

- Windows，PowerShell 7；已安装并可正常启动的 Adobe Illustrator。
- Illustrator 注册 `Illustrator.Application` COM 接口。
- 新增编号需 Arial Bold 或 Helvetica Bold。
- 核心运行不依赖 Python。打包脚本使用 Python 标准库；skill 结构校验使用 Codex 自带校验器。

此前已在 Illustrator 2026 30.0.0 上执行合成素材与实际组图验证。其他版本、复杂字体与滤镜需要另行检查；本项目不代表 Adobe 或 Nature 官方产品，也不保证期刊接收。

## 安装为 Codex skill

将本文件夹复制到 `$HOME/.codex/skills/illustrator-nature-layout`，安装时无需复制 `.local` 或 `dist`。在新聊天中调用：

```text
使用 $illustrator-nature-layout，把指定目录中的 SVG 排为 A4 工作稿。
四张子图采用紧凑 2×2，重复图例仅保留首图绘图区左上角，
增大图例行距，保留 A4 AI 母版，再导出无白边 AI、PDF、SVG。
```

## 运行合成示例

仓库内只有人工绘制的测试图，不包含科研样品结果。配置中的相对路径以配置文件所在目录为基准。

```powershell
./scripts/Invoke-IllustratorLayout.ps1 -ConfigPath ./examples/layout-a4.json -ValidateOnly
./scripts/Invoke-IllustratorLayout.ps1 -ConfigPath ./examples/layout-a4.json
```

默认写入 `outputs/demo-a4`。第二次运行前，在配置中改用新的 `outputDir`，脚本会拒绝覆盖已有输出目录。这个示例只演示基础导入、布局与导出，不包含自动裁边。

```powershell
./tests/Test-LayoutValidation.ps1
python ./scripts/package_upload.py
```

第一个命令只检查配置，不启动 Illustrator；第二个生成 `dist/illustrator-nature-layout-upload.zip`，按白名单打包公开文件，并排除所有本地历史材料。

## 目录

```text
SKILL.md                Codex 工作流入口
agents/                 skill 展示元数据
scripts/                Illustrator runner、JSX 与上传包生成器
references/             运行、Nature 规范与高级排版说明
examples/               合成 SVG 与 A4 2×2 配置
tests/                  不启动 Illustrator 的配置检查
.local/                 本机历史结果和验证材料（不上传）
dist/                   上传 ZIP 与文件清单（不进入 Git）
```

更多字段和执行限制见 [运行说明](references/automation.md)。COM 超时后先检查 Illustrator 状态，勿自动重跑或强杀应用。导出成功不等于视觉检查通过。

## 上传到 GitHub

可创建名为 `illustrator-nature-layout` 的仓库，然后上传 ZIP 中的文件，或从本地 Git 仓库提交。`.gitignore` 排除本地历史资料；打包脚本进一步用明确白名单限制内容。上传包不包含软件安装包、字体、个人科研图片及历史执行日志。

许可证：[MIT](LICENSE)。
