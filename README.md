<p align="center">
  <img src="assets/brand.svg" alt="PLXT MathSolver" width="320">
</p>

<h1 align="center">PLXT MathSolver</h1>

<p align="center"><strong>离线、结构化输入、精确解与可验证推导步骤的数学求解器</strong><br>
打开 <code>index.html</code> 即可使用，无需安装、无需构建、无需联网。</p>

<p align="center">
  <a href="CHANGELOG.md"><img src="docs/badges/version.svg" alt="release v1.0.0"></a>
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

## 为什么选择它

PLXT MathSolver 把**结果、推导与证据**一起交付：每一步都带可核查的数值或符号校验，数值解明确标注，机器搜索过程（括根、二分、采样），并且完全离线本地运行

- **完全离线**：42 个运行时文件（含 20 个字体）全部本地打包，仓库共 81 个文件；运行时零外部请求、零运行时依赖。
- **结构化输入**：公式是可点击的方框树（分式、根号、幂、矩阵、方程组），不依赖拍照识别或纯文本猜测。
- **精确优先**：大整数用 BigInt 保留全部位数（如 `100!` 的 158 位），根式、π/e、复数主值与多项式复根保持闭式。
- **可验证步骤**：613 道独立真值题的每一条步骤都带证据，未验证步骤为 0。
- **中英双语 + 明暗主题**：界面文案完整互译，主题仅改变界面配色；品牌固定不变。

## 功能一览

| 类别 | 覆盖 |
|---|---|
| 基础 | 四则、小数消去、大整数、阶乘/组合/排列、进制转换 |
| 代数 | 化简、因式分解、方程与方程组、不等式区间、多项式全部根（含复根） |
| 高等数学 | 极限（含 1^∞、单侧、无穷）、导数、不定/定/反常积分、级数、微分方程组基础 |
| 精确值 | 根式规范、对数换底、三角/反三角、Gamma、复数主值、ζ(2) |
| 线性代数 | 矩阵（行列式/逆/秩/转置/特征值）、向量（点积/叉积/模/夹角） |
| 界面 | 固定键盘、LaTeX 源码编辑与预览、函数图像、解题步骤、复用结果、复制 |

## 快速开始

1. 下载发布包并解压。
2. 直接双击根目录的 **`index.html`**（`file://` 下即可完整运行）。
3. 用底部键盘输入 `x^2 - 3*x - 4 = 0`，点 **求解**。

也可部署到 GitHub Pages：把本仓库推到 `main`，在 Settings → Pages 选择 **Deploy from a branch / root**。无需打包步骤。

> 首次使用建议：点右上角 `EN` 切换语言，点 `☾` 切换明暗主题；点 **解题步骤** 查看带证据的推导，点 **函数图像** 查看根与交点。

## 更多界面预览

| 解题步骤 | 函数图像 |
|---|---|
| <img src="docs/screenshots/steps.png" alt="带证据的解题步骤" width="100%"> | <img src="docs/screenshots/graph.png" alt="函数图像与交点" width="100%"> |

| LaTeX 高级面板 | 手机端（浅色 / 深色） |
|---|---|
| <img src="docs/screenshots/latex.png" alt="LaTeX 源码与实时预览" width="100%"> | <img src="docs/screenshots/mobile-light.png" alt="手机浅色" width="46%"> <img src="docs/screenshots/mobile-dark.png" alt="手机深色" width="46%"> |

<p align="center"><img src="docs/screenshots/brand-lock.png" alt="固定品牌：明暗主题下同一字标" width="100%"></p>

<p align="center"><img src="docs/screenshots/self-test-scorecard.png" alt="613 道自检成绩单" width="70%"></p>

## 输入示例

| 输入 | 结果 |
|---|---|
| `100!` | 158 位精确整数（不是科学计数法） |
| `x^3-1=0` | `{ -1/2 + sqrt(3)/2 i, -1/2 - sqrt(3)/2 i, 1 }` |
| `∫₀¹ log(x)dx`（定积分 0→1） | `-1`，端点奇性用单侧极限处理 |
| `(-1)^(n+1)/n`（级数 1→∞） | `log(2)`，欧拉变换加速 |
| `sin(x)=x/50` | 31 个实根全部给出 |
| `[[1,2],[3,4]]`（逆矩阵） | `[[-2, 1], [3/2, -1/2]]` |

完整能力边界与已知限制见 [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#已知限制)。

## 架构与测试

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)：模块分层、数据流、证书模型、安全模型、性能数据。
- [docs/TESTING.md](docs/TESTING.md)：613 道独立真值题的构造与判定方式、复跑命令。
- [tests/README.md](tests/README.md)：测试目录说明。

```bash
npm test              # 静态审计：语法、资源引用、i18n 词条、品牌与版本一致性（无需浏览器）
npm run test:truth    # 613 道 SymPy/mpmath 独立真值题（需 Playwright + Chromium）
npm run test:e2e      # GUI 端到端：排版、答案卡、步骤、主题与品牌
npm run verify        # 以上全部
```

当前发布版实测：**612 道严格通过 + 1 道合法参数解，算错 0、能力缺口 0、未验证步骤 0、脏答案 0**；平均 8.6 ms/题，最慢 110 ms；另有 40 个历史回归与专项脚本全部通过。

## 仓库结构

```
PLXT-MathSolver/
├── index.html              应用入口
├── assets/brand.svg        固定的 W3C SVG 字标
├── css/                    界面样式与公式盒样式
├── js/                     求解内核、精确层、模型、渲染、编辑器、键盘、绘图、LaTeX、i18n
├── vendor/                 math.js 3.29.1 / KaTeX 0.16.11（本地打包）
├── docs/                   架构、测试、截图与本地徽章
├── tests/                  静态审计、真值表、判定器、端到端
├── .github/                CI 与 Issue/PR 模板
├── README.md / README.en.md
├── CHANGELOG.md / CONTRIBUTING.md / SECURITY.md / CODE_OF_CONDUCT.md
├── LICENSE                 项目代码 MIT
└── package.json            零运行时依赖
```

## 第三方组件与许可

| 组件 | 版本 | 许可 | 全文 |
|---|---|---|---|
| math.js | 3.29.1 | Apache-2.0 | `LICENSES/mathjs-Apache-2.0.txt` |
| KaTeX（JS / CSS / fonts） | 0.16.11 | MIT | `LICENSES/katex-MIT.txt` |

项目自身代码采用 [MIT](LICENSE)。所有第三方文件均以原样本地打包，未修改其内容；应用运行时不发起任何网络请求。

## 参与贡献

欢迎issue与 PR。请先阅读 [CONTRIBUTING.md](CONTRIBUTING.md)、[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)；安全相关问题请按 [SECURITY.md](SECURITY.md) 私下报告。新增数学能力时，请同时在 `tests/oracle/gen_cases.py` 中加入独立真值用例，并保证中英文文档同步更新。
