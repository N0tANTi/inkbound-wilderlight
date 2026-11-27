![墨林残枫 · INKBOUND](docs/banner-snow.jpg)

# 墨林残枫 · INKBOUND

> 基于开源项目 [Wilderlight（荒野微光）](https://github.com/awplanets/Wilderlight)（MIT License）的**东方水墨电影视觉二创版**。

[![观看 1080p 电影演示成片（含古琴/尺八/太古战鼓原声）](docs/bloodmoon-warlord.jpg)](docs/inkbound-cinema-demo.mp4)

**[▶ 查看 1080p 电影演示成片 `docs/inkbound-cinema-demo.mp4`](docs/inkbound-cinema-demo.mp4)**

---

## 视觉重构亮点

- **素雪墨林 → 残枫血月 → 黑泽留朱**：重写 Three.js GPU 笔触调色板与光照过渡（`src/original-world.js`、`src/night-lighting.js`、`src/night-atmosphere.js`），将白桦林重构为宣纸霜雪、焦墨林干、漫天飞雪与朱砂残枫，并无缝演进至血月长夜与高反差黑白留朱影调。
- **电影级全屏后处理管线**：基于深度缓冲实现真实浅景深虚化（Bokeh DOF）、宽银幕胶片光晕（Anamorphic Bloom / Halation）、丁达尔体积光束、宣纸肌理、35mm 动态胶片颗粒与 2.39:1 宽银幕画幅。
- **飞白毛笔特效着色器**：重写旋风斩、剑气、火阵与 Boss 预警（`src/advanced-effects.js`、`src/effects.js`），用 UV 参数化 3D 飘带与自定义 GLSL 飞白笔触着色器取代纯色圆环。
- **极简去字化观影体验 & 五幕导演镜头**：内置自动五幕电影运镜系统（`src/cinema-director.js`），支持低机位跟拍、升格慢动作特写、血月演进与玄骨魔将对决。

| 飞白墨焰旋风 | 黑泽留朱影调 |
| --- | --- |
| ![飞白墨焰旋风](docs/combat-whirlwind.jpg) | ![黑泽留朱影调](docs/kurosawa-shadow.jpg) |

---

## 本地运行

项目零构建依赖，需要 Python 3.7+ 及支持 WebGL 2 的现代浏览器：

```bash
python3 start.py
```

Windows 可运行：

```powershell
py -3 start.py
```

浏览器打开 `http://127.0.0.1:8000/` 后：
- 点击 **「观 影」**：进入无 UI 干扰的自动五幕电影演示模式。
- 点击 **「入 林」**：进入手动游玩模式（`WASD` 移动、`空格` 闪避、`Esc` 暂停）。

---

## 致谢与许可

- 原作设计与核心引擎来自 **DynamicWang / AWPlanet** 的开源项目 [Wilderlight](https://github.com/awplanets/Wilderlight)，代码遵循 **MIT License**（见 [LICENSE](LICENSE)）。
- 本仓库已移除原作 `docs/` 中保留版权的官方宣传图与实录视频，全部替换为本二创版本的实时渲染画面与成片。
- 第三方模型（KayKit、Poly Haven）、音效及字体许可详见 [THIRD_PARTY.md](THIRD_PARTY.md) 及 `licenses/` 目录。
