<p align="center">
  <img src="assets/brand.svg" alt="PLXT MathSolver" width="320">
</p>

<h1 align="center">PLXT MathSolver</h1>

<p align="center"><strong>离线、结构化输入、精确解与可验证推导步骤的数学求解器</strong><br>
打开 <code>index.html</code> 即可使用，无需安装、无需构建；离线求解内核无需联网，
可选的 AI 功能在用户主动请求时才发起网络访问。</p>

<p align="center">
  <a href="CHANGELOG.md"><img src="docs/badges/version.svg" alt="release v2.0.0"></a>
  <a href="docs/TESTING.md"><img src="docs/badges/tests.svg" alt="613 tests passing"></a>
  <a href="LICENSE"><img src="docs/badges/license.svg" alt="MIT license"></a>
  <a href="docs/ARCHITECTURE.md"><img src="docs/badges/offline.svg" alt="offline"></a>
  <a href="README.en.md"><img src="docs/badges/i18n.svg" alt="zh-CN | en"></a>
  <a href="docs/ARCHITECTURE.md#可访问性"><img src="docs/badges/a11y.svg" alt="accessibility"></a>
  <a href="package.json"><img src="docs/badges/deps.svg" alt="0 runtime dependencies"></a>
</p>

<p align="center"><a href="README.en.md"><strong>English →</strong></a> · 简体中文 ·
<a href="docs/ARCHITECTURE.md">架构</a> · <a href="docs/TESTING.md">测试</a> · <a href="CHANGELOG.md">更新日志</a></p>

---

<img src="docs/screenshots/desktop-light.png" alt="浅色主题桌面界面" width="49%">
<img src="docs/screenshots/desktop-dark.png" alt="深色主题桌面界面" width="49%">

## 特性

- **离线求解内核**：运行时文件与字体全部本地打包，求解不产生外部请求、零运行时依赖。
- **结构化输入**：公式是可点击的方框树（分式、根号、幂、矩阵、方程组），不依赖拍照识别或文本猜测。
- **精确优先**：大整数以 BigInt 保留全部位数，根式、π/e、复数主值与多项式复根保持闭式。
- **可验证步骤**：每条推导步骤附带机器可核查的证据；数值解与完整求根过程均有明确标注。
- **可选 AI 功能**：用户自行配置 Base URL、API Key、模型与思考等级；支持 OpenAI 兼容、Anthropic、Gemini 三种流式协议；配置仅存于本机。AI 通过工具提交答案、绘图、本地计算与追问，答案复用原有展示区并以 KaTeX 排版为可读形式（如 `(x,y,z) = (6√3/5, 12/5, 4√3/5)`），思考与工具调用默认折叠，推导流式呈现，支持多轮对话与会话管理。
- **中英双语与明暗主题**：界面文案完整互译，主题仅改变界面配色，品牌标识固定不变。

## 功能一览

| 类别 | 覆盖 |
|---|---|
| 基础 | 四则运算、小数消去、大整数、阶乘/组合/排列、进制转换 |
| 代数 | 化简、因式分解、方程与方程组、不等式区间、多项式全部根（含复根） |
| 高等数学 | 极限（含 1^∞、单侧、无穷）、导数、不定/定/反常积分、级数、微分方程组基础 |
| 精确值 | 根式规范、对数换底、三角/反三角、Gamma、复数主值、ζ(2) |
| 线性代数 | 矩阵（行列式/逆/秩/转置/特征值）、向量（点积/叉积/模/夹角） |
| 界面 | 固定键盘、LaTeX 源码编辑与预览、函数图像、解题步骤、结果复用与复制 |

## 快速开始

1. 下载发布包并解压。
2. 直接打开根目录的 **`index.html`**（`file://` 下即可完整运行）。
3. 用底部键盘输入 `x^2 - 3*x - 4 = 0`，点击 **求解**。

也可部署到 GitHub Pages：将仓库推送到 `main`，在 Settings → Pages 选择 **Deploy from a branch / root**，无需构建步骤。

> 右上角 `EN` 切换语言，`☾` 切换明暗主题；**解题步骤** 展示带证据的推导，**函数图像** 展示根与交点。

## 界面预览

| 解题步骤 | 函数图像 |
|---|---|
| <img src="docs/screenshots/steps.png" alt="带证据的解题步骤" width="100%"> | <img src="docs/screenshots/graph.png" alt="函数图像与交点" width="100%"> |

| LaTeX 高级面板 | 手机端（浅色 / 深色） |
|---|---|
| <img src="docs/screenshots/latex.png" alt="LaTeX 源码与实时预览" width="100%"> | <img src="docs/screenshots/mobile-light.png" alt="手机浅色" width="46%"> <img src="docs/screenshots/mobile-dark.png" alt="手机深色" width="46%"> |

<p align="center"><img src="docs/screenshots/brand-lock.png" alt="固定品牌：明暗主题下同一字标" width="100%"></p>

## 计算能力展示

以下是求解内核在复杂 / 高等表达式上的真实结果（输入与答案一一对应，均来自独立真值题）。

| 极限 | 无穷级数 |
|---|---|
| <img src="docs/screenshots/advanced-limit.png" alt="极限 lim_{x→0} sin(x)/x → 1" width="100%"> | <img src="docs/screenshots/advanced-series.png" alt="级数 1/n² → π²/6" width="100%"> |

| 逆矩阵 | 根式系数方程组 |
|---|---|
| <img src="docs/screenshots/advanced-matrix.png" alt="逆矩阵" width="100%"> | <img src="docs/screenshots/advanced-radical.png" alt="链式等式根式方程组闭式解" width="100%"> |

| 大整数阶乘 |
|---|
| <img src="docs/screenshots/advanced-bigint.png" alt="100! 精确大整数" width="100%"> |

## AI 功能

| AI 工作区（浅色） | AI 工作区（深色） |
|---|---|
| <img src="docs/screenshots/ai-light.png" alt="AI 答案、推导与对话" width="100%"> | <img src="docs/screenshots/ai-dark.png" alt="深色主题 AI 工作区" width="100%"> |

<p align="center"><img src="docs/screenshots/ai-config.png" alt="AI 配置面板" width="100%"></p>

> 右上角 `AI` 切换 AI 工作区；首次使用在「AI 配置」中填写接口地址、API Key 与模型并保存。
> 编辑算式后点击「交由 AI 处理」，答案写入原有答案区并以 LaTeX 排版（带标签、根号与分式），思考与工具调用默认折叠，推导流式呈现。
> 下方输入框可继续追问；算式变更后可选择追加到当前会话或开启新对话。

## 输入示例

| 输入 | 结果 |
|---|---|
| `100!` | 158 位精确整数 |
| `x^3-1=0` | `{ -1/2 + sqrt(3)/2 i, -1/2 - sqrt(3)/2 i, 1 }` |
| `∫₀¹ log(x)dx`（定积分 0→1） | `-1`，端点奇性以单侧极限处理 |
| `(-1)^(n+1)/n`（级数 1→∞） | `log(2)`，欧拉变换加速 |
| `sin(x)=x/50` | 给出全部 31 个实根 |
| `lim_{x→0} sin(x)/x`（极限） | `1` |
| `1/n^2`（n=1→∞ 求和） | `π²/6` |
| `−√3(x−2√3)=y=√3z; √3x−3y−√3z+6=0`（链式根式方程组）| `(x,y,z) = (6√3/5, 12/5, 4√3/5)`，闭式根式解 |
| `[[1,2],[3,4]]`（逆矩阵） | `[[-2, 1], [3/2, -1/2]]` |

完整能力边界与已知限制见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#已知限制)。

## 架构与测试

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)：模块分层、数据流、证书模型、安全模型与性能数据。
- [docs/TESTING.md](docs/TESTING.md)：独立真值题的构造与判定方式及复跑命令。
- [tests/README.md](tests/README.md)：测试目录说明。

```bash
npm test              # 静态仓库审计（无需浏览器）
npm run test:truth    # 613 道 SymPy/mpmath 独立真值题（需 Playwright + Chromium）
npm run test:e2e      # GUI 端到端测试
npm run test:ai       # AI 工作区测试（mock 流式响应，无外部请求）
npm run verify        # 执行以上全部
```

## 仓库结构

```
PLXT-MathSolver/
├── index.html              应用入口
├── assets/brand.svg        固定的 W3C SVG 字标
├── css/                    界面样式与公式盒样式
├── js/                     求解内核、精确层、模型、渲染、编辑器、键盘、绘图、LaTeX、i18n、AI 集成
├── vendor/                 math.js 3.29.1 / KaTeX 0.16.11（本地打包）
├── docs/                   架构、测试、截图与本地徽章
├── tests/                  静态审计、真值表、判定器、端到端测试
├── .github/                CI 与 Issue/PR 模板
├── README.md / README.en.md
├── CHANGELOG.md / CONTRIBUTING.md / SECURITY.md / CODE_OF_CONDUCT.md
├── RELEASE_SUMMARY.md
├── LICENSE                 项目代码 MIT
├── LICENSES/               第三方许可全文
└── package.json            零运行时依赖
```

## 第三方组件与许可

| 组件 | 版本 | 许可 | 全文 |
|---|---|---|---|
| math.js | 3.29.1 | Apache-2.0 | `LICENSES/mathjs-Apache-2.0.txt` |
| KaTeX（JS / CSS / fonts） | 0.16.11 | MIT | `LICENSES/katex-MIT.txt` |

项目自身代码采用 [MIT](LICENSE)。第三方文件以原样本地打包；应用运行时不发起网络请求。

## 参与贡献

欢迎 issue 与 PR。请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 与 [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)；安全相关问题请按 [SECURITY.md](SECURITY.md) 私下报告。新增数学能力时，应在 `tests/oracle/gen_cases.py` 中补充独立真值用例，并保持中英文文档同步。
