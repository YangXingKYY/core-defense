# -*- coding: utf-8 -*-
"""生成《计算机图形学》实验四/五/六 实验小结 Word 文档。"""

import os
from pathlib import Path
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.enum.section import WD_SECTION
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "lab-shots"
OUT = ROOT / "实验四五六_实验小结.docx"

DARK = "1F3864"
BLUE = "2F5597"
GRAY = "595959"
BODY_SIZE = 10.5


# ---------------------------------------------------------------- 基础工具

def set_run_font(run, name="宋体", ascii_name="Times New Roman", size=BODY_SIZE,
                 bold=False, color=None, italic=False):
    run.font.name = ascii_name
    run.font.size = Pt(size)
    run.font.bold = bold
    run.font.italic = italic
    if color:
        run.font.color.rgb = RGBColor.from_string(color)
    rPr = run._element.get_or_add_rPr()
    rFonts = rPr.find(qn("w:rFonts"))
    if rFonts is None:
        rFonts = OxmlElement("w:rFonts")
        rPr.append(rFonts)
    rFonts.set(qn("w:ascii"), ascii_name)
    rFonts.set(qn("w:hAnsi"), ascii_name)
    rFonts.set(qn("w:eastAsia"), name)


def shade(cell, fill):
    tcPr = cell._tc.get_or_add_tcPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    tcPr.append(shd)


def shade_para(p, fill):
    pPr = p._p.get_or_add_pPr()
    shd = OxmlElement("w:shd")
    shd.set(qn("w:val"), "clear")
    shd.set(qn("w:color"), "auto")
    shd.set(qn("w:fill"), fill)
    pPr.append(shd)


def body(text, indent=True, space_after=5, size=BODY_SIZE, color=None, bold_lead=None):
    p = doc.add_paragraph()
    pf = p.paragraph_format
    pf.space_before = Pt(0)
    pf.space_after = Pt(space_after)
    pf.line_spacing = 1.38
    if indent:
        pf.first_line_indent = Pt(21)
    if bold_lead:
        r = p.add_run(bold_lead)
        set_run_font(r, size=size, bold=True, color=color or "000000")
    r = p.add_run(text)
    set_run_font(r, size=size, color=color or "000000")
    return p


def bullet(text, size=BODY_SIZE):
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(2)
    p.paragraph_format.line_spacing = 1.3
    r = p.add_run(text)
    set_run_font(r, size=size)
    return p


def h1(text, new_page=True):
    p = doc.add_heading(level=1)
    p.paragraph_format.page_break_before = new_page
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(10)
    r = p.add_run(text)
    set_run_font(r, name="黑体", ascii_name="Arial", size=18, bold=True, color=DARK)
    return p


def h2(text):
    p = doc.add_heading(level=2)
    p.paragraph_format.space_before = Pt(12)
    p.paragraph_format.space_after = Pt(5)
    r = p.add_run(text)
    set_run_font(r, name="黑体", ascii_name="Arial", size=13, bold=True, color=BLUE)
    return p


def h3(text):
    p = doc.add_heading(level=3)
    p.paragraph_format.space_before = Pt(8)
    p.paragraph_format.space_after = Pt(3)
    r = p.add_run(text)
    set_run_font(r, name="黑体", ascii_name="Arial", size=11, bold=True, color="333333")
    return p


def caption(text, above=False):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(8 if above else 3)
    p.paragraph_format.space_after = Pt(3 if above else 9)
    if above:
        p.paragraph_format.keep_with_next = True
    r = p.add_run(text)
    set_run_font(r, size=9, color=GRAY, bold=above)
    return p


def figure(name, cap, width_cm=15.4):
    path = os.path.join(SHOTS, name)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(4)
    p.paragraph_format.space_after = Pt(0)
    p.paragraph_format.keep_with_next = True
    p.add_run().add_picture(path, width=Cm(width_cm))
    caption(cap)


def formula(text, size=11):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(3)
    p.paragraph_format.space_after = Pt(3)
    r = p.add_run(text)
    set_run_font(r, name="Cambria Math", ascii_name="Cambria Math", size=size)
    return p


def code(text):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(3)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.left_indent = Cm(0.4)
    p.paragraph_format.line_spacing = 1.0
    shade_para(p, "F2F5F8")
    r = p.add_run(text)
    set_run_font(r, name="宋体", ascii_name="Consolas", size=8)
    return p


def table(headers, rows, widths, cap=None, font_size=8.8, center_cols=None):
    if cap:
        caption(cap, above=True)
    total = sum(widths)
    widths = [w * 16.05 / total for w in widths]
    t = doc.add_table(rows=1, cols=len(headers))
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False
    center_cols = center_cols or []

    trPr = t.rows[0]._tr.get_or_add_trPr()
    tblHeader = OxmlElement("w:tblHeader")
    tblHeader.set(qn("w:val"), "true")
    trPr.append(tblHeader)

    hdr = t.rows[0].cells
    for i, h in enumerate(headers):
        hdr[i].text = ""
        hdr[i].width = Cm(widths[i])
        hdr[i].vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = hdr[i].paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_after = Pt(1)
        p.paragraph_format.space_before = Pt(1)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(h)
        set_run_font(r, size=font_size, bold=True)
        shade(hdr[i], "DCE6F1")

    for row in rows:
        new_row = t.add_row()
        trPr2 = new_row._tr.get_or_add_trPr()
        cant = OxmlElement("w:cantSplit")
        trPr2.append(cant)
        cells = new_row.cells
        for i, v in enumerate(row):
            cells[i].width = Cm(widths[i])
            cells[i].vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            p = cells[i].paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER if i in center_cols or i == 0 else WD_ALIGN_PARAGRAPH.LEFT
            p.paragraph_format.space_after = Pt(1)
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.line_spacing = 1.12
            r = p.add_run(str(v))
            set_run_font(r, size=font_size)

    p = doc.add_paragraph()
    p.paragraph_format.space_after = Pt(2)
    return t


def setup_document():
    doc = Document()
    section = doc.sections[0]
    section.page_width = Cm(21.0)
    section.page_height = Cm(29.7)
    section.top_margin = Cm(2.3)
    section.bottom_margin = Cm(2.2)
    section.left_margin = Cm(2.4)
    section.right_margin = Cm(2.4)
    section.different_first_page_header_footer = True

    normal = doc.styles["Normal"]
    normal.font.name = "Times New Roman"
    normal.font.size = Pt(BODY_SIZE)
    normal.element.rPr.rFonts.set(qn("w:eastAsia"), "宋体")

    # 页眉
    hp = section.header.paragraphs[0]
    hp.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    hr = hp.add_run("计算机图形学 · 实验四 / 五 / 六 实验小结")
    set_run_font(hr, size=8.5, color="808080")

    # 页脚页码
    fp = section.footer.paragraphs[0]
    fp.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r1 = fp.add_run("— ")
    set_run_font(r1, size=9, color=GRAY)
    r2 = fp.add_run()
    fld1 = OxmlElement("w:fldChar")
    fld1.set(qn("w:fldCharType"), "begin")
    instr = OxmlElement("w:instrText")
    instr.set(qn("xml:space"), "preserve")
    instr.text = "PAGE"
    fld2 = OxmlElement("w:fldChar")
    fld2.set(qn("w:fldCharType"), "end")
    r2._r.append(fld1)
    r2._r.append(instr)
    r2._r.append(fld2)
    set_run_font(r2, size=9, color=GRAY)
    r3 = fp.add_run(" —")
    set_run_font(r3, size=9, color=GRAY)

    doc.core_properties.title = "计算机图形学 实验四/五/六 实验小结"
    doc.core_properties.subject = "实验小结要求内容：截图、参数记录、对比表、公式与思考题"
    return doc


def cover():
    for _ in range(4):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(0)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("计算机图形学")
    set_run_font(r, name="黑体", ascii_name="Arial", size=20, bold=True, color=GRAY)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(10)
    r = p.add_run("实验四 · 实验五 · 实验六")
    set_run_font(r, name="黑体", ascii_name="Arial", size=30, bold=True, color=DARK)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(6)
    r = p.add_run("实 验 小 结")
    set_run_font(r, name="黑体", ascii_name="Arial", size=24, bold=True, color=BLUE)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p.paragraph_format.space_before = Pt(18)
    r = p.add_run("三维模型表示综合可视化 · 光照材质与 PBR 场景 · 纹理采样与程序化着色器")
    set_run_font(r, size=11, color=GRAY)

    for _ in range(6):
        p = doc.add_paragraph()
        p.paragraph_format.space_after = Pt(0)

    info = [
        ("姓　　名：", "________________"),
        ("学　　号：", "________________"),
        ("班　　级：", "________________"),
        ("实验环境：", "Three.js r187 / WebGL 2.0 / Chrome / Windows 11"),
        ("日　　期：", "2026 年 11 月 18 日"),
    ]
    for k, v in info:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(4)
        p.paragraph_format.space_after = Pt(4)
        r1 = p.add_run(k)
        set_run_font(r1, size=11, bold=True)
        r2 = p.add_run(v)
        set_run_font(r2, size=11)

    doc.add_page_break()


def preface():
    h1("文档说明", new_page=False)
    body("本文档按照《计算机图形学实验指导书》实验四、实验五、实验六“七、实验小结”的三项要求组织，"
         "汇总了实机运行的截图、参数记录、网格与性能测量数据、核心公式、对比表格以及思考题解答。"
         "实验工程与主体实验报告由本人另行整理，本文档只提供小结部分所需的内容与证据。")

    body("文档中的所有三维画面均由 Three.js r187 实验台在浏览器中实际渲染并截取（1600×900，WebGL 2.0），"
         "不是示意图。网格诊断数据由同一份几何数据离线统计得到；实验六的帧时间在 Chrome（ANGLE / Intel UHD Graphics，"
         "Direct3D 11）上测量，方法与局限在 6.1 节说明。")

    body("需要说明的一点：实验四的 B 样条部分按指导书“Bezier、B 样条基函数或 de Casteljau 中间层三者任选”的要求，"
         "实现的是 Bezier 曲线与 de Casteljau 递推可视化，B 样条只在公式与分析中讨论；点云与隐式曲面两项均已完成。")

    h2("内容索引")
    for line in [
        "实验四　三维模型表示综合可视化 —— 六类视图、网格诊断、曲线曲面参数、表示方法对比、公式与思考题",
        "实验五　光照、材质与 PBR 场景 —— 三种材质对照、5×5 材质矩阵、色调映射、颜色空间、错误配置与思考题",
        "实验六　纹理采样与程序化着色器 —— 寻址与过滤、MipMap 与各向异性、TBN、噪声与 SDF、性能与诊断、思考题",
    ]:
        p = doc.add_paragraph()
        p.paragraph_format.left_indent = Cm(0.6)
        p.paragraph_format.space_after = Pt(3)
        r = p.add_run(line)
        set_run_font(r, size=10.5)


# ---------------------------------------------------------------- 实验四

def lab4():
    h1("实验四　三维模型表示综合可视化")

    h2("4.1　六类视图与参数记录")
    body("实验台包含网格、Bezier 曲线、Bezier 曲面、Chaikin 细分、点云、隐式/CSG 六类视图，统一相机、坐标网格与深色背景，"
         "每幅画面左上角标注实验类型与关键参数，左下角为图例。以下截图与记录一一对应。")

    figure("lab4-mesh.png",
           "图 4-1　网格属性检查与着色方式对照：左为高密度平滑着色（3381 顶点 / 6400 三角形），"
           "右为低密度平面着色（513 顶点 / 896 三角形）")
    body("左球使用 TorusKnotGeometry(0.95, 0.3, 160, 20)，顶点法线由几何体自动生成并归一化，三角形之间共享顶点法线，"
         "因此光照在面与面之间连续插值；右球使用 TorusKnotGeometry(0.95, 0.3, 56, 8) 并开启 flatShading，"
         "每个三角形使用独立的面法线，因此能看到明显的棱面。两球均叠加了线框与顶点显示，黄色箭头为若干顶点的法线方向（局部坐标）。"
         "同一几何、同一光照下，左球轮廓光滑但没有细节，右球棱角清楚但轮廓呈多边形，这组对照直接说明“几何密度决定轮廓精度、"
         "法线属性决定明暗连续性”。")

    figure("lab4-bezier.png",
           "图 4-2　三次 Bezier 曲线与 de Casteljau 递推：4 个控制点，t = 0.45，160 段采样")
    body("控制点 P0(−4, −1, 0)、P1(−1.6, 2.6, 0)、P2(1.6, −2.6, 0)、P3(4, 1, 0)（均为世界坐标，z = 0）。曲线按 t = i/160 采样 161 个点，"
         "再以 Catmull-Rom 曲线穿过这些采样点、用 200 段 × 8 边的管道网格渲染。t = 0.45 时三层线性插值的中点为："
         "Q0(−2.9200, 0.6200)、Q1(−0.1600, 0.2600)、"
         "Q2(2.6800, −0.9800)；R0(−1.6780, 0.4580)、R1(1.1180, −0.2980)；最终 B(0.45) = (−0.4198, 0.1178)。"
         "白点为 de Casteljau 求值结果，与三次 Bernstein 多项式直接求值的结果逐分量一致（误差 < 10⁻⁹）。")

    figure("lab4-surface.png",
           "图 4-3　4×4 张量积 Bezier 曲面：16 个控制点、28×28 采样网格，青/绿线为 u/v 等参线")
    body("控制点按 x = −3 + 2i、z = −3 + 2j（i, j = 0…3）布置，高度 y = 1.2 + 0.8·sin(1.1i) + 0.6·cos(1.3j) 制造起伏。"
         "曲面按 28×28 个参数区间采样，生成 841 个顶点、1568 个三角形；图中同时绘制了 4×4 控制网、16 个控制点与 u/v 两个方向的等参线。"
         "曲面被控制网“包裹”且只经过四个角点，符合 Bezier 曲面的端点插值性质。")

    figure("lab4-subdiv.png",
           "图 4-4　Chaikin 切角细分 0–4 级：闭合折线 7 → 14 → 28 → 56 → 112 个顶点")
    body("对同一条 7 顶点闭合折线连续执行 4 次 Chaikin 规则，每级把每条边替换为按 1/4、3/4 切分的两个新点，"
         "顶点数按 2 倍增长。L0 为原始多边形，L1 的尖角被削平，L2—L4 逐渐逼近一条二次 B 样条极限曲线。"
         "五条曲线并排显示，可直接观察“细分带来的光滑度提升”以及“每升一级只增加一倍的存储”。")

    figure("lab4-pointcloud.png",
           "图 4-5　点云表示与密度对比：同一球面分别采样 3000 点（左）与 30000 点（右），颜色按高度映射")
    body("点云用 Fibonacci 球面分布生成，避免经纬采样在两极的聚集。左图 3000 点时表面出现明显空隙，右图 30000 点时点间距离小于"
         "一个像素，视觉上接近连续表面，但仍然是离散采样：没有拓扑、没有面法线，放大后必然露出空隙。")

    figure("lab4-sdf.png",
           "图 4-6　隐式曲面：SDF 平滑并集再减去小球，96 步 ray marching，中心差分法线 + Fresnel 边缘光")
    body("场景为：球（半径 0.72，位于 x = −0.55）与立方体（半边长 0.62，位于 x = 0.58）用 k = 0.28 的 smin 平滑并集，"
         "再用 max(d, −d_sphere) 减去一个半径 0.34 的小球形成空腔。片元着色器对每个像素沿射线迭代 96 次，"
         "当 |d| < 0.001 判定命中、t > 7.0 判定未命中；法线由六个采样点的中心差分得到。图中可见并集接缝被平滑过渡，"
         "空腔边缘同时出现紫色 Fresnel 边缘光，说明隐式表示可以直接做 CSG 组合而无需重新三角化。")

    h2("4.2　网格诊断结果")
    body("对实验用的两只 Torus Knot 网格逐三角形检查：退化三角形（叉积模长 < 10⁻¹²）、位置重复顶点、边界边（仅被 1 个面使用）、"
         "非流形边（被 3 个及以上面使用）、绕序不一致边（同一无向边的两次使用方向相同）、法线长度异常，结果如表 4-1。")

    table(
        ["指标", "高模（平滑）", "低模（平面）", "注入缺陷后"],
        [
            ["顶点数 / 三角形数 / 索引数", "3381 / 6400 / 19200", "513 / 896 / 2688", "3381 / 6400 / 19200"],
            ["位置重复的顶点", "181", "65", "181"],
            ["按位置焊接后的顶点数", "3200", "448", "3200"],
            ["退化三角形", "0", "0", "0"],
            ["边界边（仅 1 个面）", "360", "128", "360"],
            ["非流形边（≥3 个面）", "0", "0", "0"],
            ["绕序不一致边", "0", "0", "6"],
            ["法线长度异常", "0（3381 条均为单位向量）", "0（513 条均为单位向量）", "0"],
            ["包围盒尺寸", "3.144 × 3.284 × 1.549", "3.129 × 3.271 × 1.535", "3.144 × 3.284 × 1.549"],
        ],
        widths=[5.2, 4.6, 4.4, 3.4],
        cap="表 4-1　网格诊断结果（同一份几何数据的离线统计）",
        center_cols=[1, 2, 3],
    )

    body("结果分析：")
    bullet("两只网格都没有退化三角形、非流形边和绕序错误，法线全部归一化，属于“干净”的封闭网格。")
    bullet("360 条边界边（低模 128 条）并不是几何开口。Torus Knot 在 UV 接缝处拆分了顶点，导致同一位置存在 181 个（低模 65 个）"
           "索引不同的重复顶点；按位置焊接后顶点数降为 3200（低模 448），边界边与非流形边同时归零，说明接缝只是参数化接缝，"
           "曲面在几何上是封闭的。这也是“重复顶点”必须结合 UV 与拓扑一起判断的原因。")
    bullet("为验证检测器有效，把前 10 个三角形的绕序翻转后重新诊断，绕序不一致边从 0 变为 6。数量不是 30，是因为被翻转三角形"
           "之间共享的内部边，两次反向相互抵消，只有翻转区域与正常区域交界处的边会被检测到。")

    h2("4.3　Bezier / B 样条核心公式与递推")
    body("n 次 Bezier 曲线的 Bernstein 形式为：")
    formula("B(t) = Σᵢ₌₀ⁿ C(n, i) (1 − t)ⁿ⁻ⁱ tⁱ Pᵢ ,  t ∈ [0, 1]")
    body("de Casteljau 算法把上式改写为反复的线性插值，数值上更稳定，也直接对应图 4-2 的三层中间点：")
    formula("Pᵢ⁰ = Pᵢ ;  Pᵢʳ = (1 − t) Pᵢʳ⁻¹ + t Pᵢ₊₁ʳ⁻¹ ,  r = 1…n ;  B(t) = P₀ⁿ")
    body("以本实验的 t = 0.45 代入，第一层得到 Q0、Q1、Q2，第二层得到 R0、R1，第三层得到 B(0.45)，"
         "与 Bernstein 形式逐分量一致（4.1 节数据）。")
    body("4×4 控制点的张量积 Bezier 曲面为两条 Bezier 曲线的直积：")
    formula("S(u, v) = Σᵢ₌₀³ Σⱼ₌₀³ Bᵢ³(u) Bⱼ³(v) Pᵢⱼ")
    body("B 样条把单段多项式改为分段多项式，p 次 B 样条曲线为：")
    formula("C(u) = Σᵢ₌₀ⁿ Nᵢ,ₚ(u) Pᵢ")
    body("基函数由 Cox–de Boor 递推给出（节点向量 u₀ ≤ u₁ ≤ … ≤ uₘ）：")
    formula("Nᵢ,₀(u) = 1（uᵢ ≤ u < uᵢ₊₁），否则 0")
    formula("Nᵢ,ₚ(u) = (u − uᵢ)/(uᵢ₊ₚ − uᵢ) · Nᵢ,ₚ₋₁(u) + (uᵢ₊ₚ₊₁ − u)/(uᵢ₊ₚ₊₁ − uᵢ₊₁) · Nᵢ₊₁,ₚ₋₁(u)")
    body("与 Bezier 的全局基函数不同，Nᵢ,ₚ(u) 只在 [uᵢ, uᵢ₊ₚ₊₁) 上非零，这是 B 样条“局部支撑”的来源，也是思考题 1 的关键。")

    h2("4.4　细分层级带来的质量与开销")
    table(
        ["级别", "顶点数", "相对 L0", "本级新增", "形态观察"],
        [
            ["L0", "7", "1×", "—", "原始七边形，7 个尖角"],
            ["L1", "14", "2×", "7", "每个角被削平，折线仍明显"],
            ["L2", "28", "4×", "14", "轮廓接近凸包，放大可见折线"],
            ["L3", "56", "8×", "28", "只有放大时才看出折线"],
            ["L4", "112", "16×", "56", "轮廓平滑，逼近二次 B 样条极限曲线"],
        ],
        widths=[2.2, 3.0, 3.0, 3.2, 6.4],
        cap="表 4-2　Chaikin 细分 0–4 级的规模与形态",
        center_cols=[0, 1, 2, 3],
    )
    body("质量方面：Chaikin 规则每次把角点替换为 1/4、3/4 处的两个新点，极限曲线是二次 B 样条，具有 C¹ 连续；"
         "折线的尖角被系统性“切掉”，曲线整体向控制多边形的凸包内部收缩。层级越高，曲线越接近极限曲线，"
         "但 L3 与 L4 的肉眼差别已经很小——因为此时每段长度已经小于一个屏幕像素。")
    body("开销方面：顶点数每级翻倍，L4 相对 L0 是 16 倍顶点、16 倍几何显存；若推广到 Loop / Catmull–Clark 曲面细分，"
         "三角形数每级变为 4 倍，L4 就是 256 倍。收益却在递减：细分只能让已有控制网格更光滑，不能凭空增加细节。"
         "工程上应设置“屏幕空间边长小于约 1 像素即停止”的自适应细分，或使用 GPU 曲面细分着色器按视距控制层级。")

    h2("4.5　六类表示方法对比与选型")
    table(
        ["表示方法", "表达能力", "精度与可控性", "存储 / 复杂度", "编辑方式", "渲染成本"],
        [
            ["三角网格", "任意拓扑与细节，可表达尖锐特征", "精度由采样密度决定", "O(V + F)，索引共享顶点", "顶点/面级编辑直观，拓扑修改困难", "光栅化最快，工业标准"],
            ["参数曲线/曲面", "光滑解析曲面，难以表达任意拓扑与尖锐边", "控制点少、精度高，可精确求值", "极小（仅控制点）", "控制点编辑；Bezier 全局影响，B 样条局部影响", "需按参数细分后三角化"],
            ["细分曲面", "兼顾光滑与任意拓扑，适合角色/有机体", "极限曲面光滑，精度由层级决定", "中；每级 2×（曲线）或 4×（曲面）", "编辑低模控制网格即可", "细分成本随层级指数增长"],
            ["点云", "直接表达扫描数据，无拓扑假设", "精度取决于采样密度与噪声", "O(N)，大规模时很占内存", "难以直接编辑，需先重建", "点精灵/splatting，无真实遮挡与光照"],
            ["隐式曲面 / SDF", "布尔组合与平滑融合强，擅长有机融合体", "表面精度受步长与迭代次数限制", "小（一个函数或体素网格）", "改参数/函数即可，难以局部拉伸", "ray marching 每像素多步，开销大"],
            ["CSG / B-rep", "精确实体布尔，CAD 的标准表示", "尺寸精确，可回到工程图", "大（拓扑 + 解析曲面）", "特征级编辑强，适合参数化设计", "需三角化后交给 GPU"],
        ],
        widths=[3.0, 4.2, 3.6, 3.4, 4.0, 3.6],
        cap="表 4-3　六类三维表示方法对比",
        font_size=8.2,
    )

    body("针对四个典型场景的选型结论：")
    table(
        ["场景", "首选表示", "理由", "辅助手段"],
        [
            ["数字文物", "高密度三角网格 + 纹理", "扫描数据可直接三角化，渲染管线成熟，细节靠纹理补足", "保留原始点云存档；法线贴图补微观细节"],
            ["工业 CAD", "B-rep + NURBS", "尺寸精确、特征可编辑、可出工程图", "导出三角网格用于实时预览"],
            ["粒子扫描 / 科学可视化", "点云", "数据原生就是离散点，无需先假设拓扑", "Poisson / MLS 重建为网格用于光照"],
            ["医学体数据", "体数据 / 标量场", "保留内部结构，可调等值面阈值", "Marching Cubes 提取等值面后渲染"],
        ],
        widths=[3.4, 4.2, 7.2, 5.6],
        cap="表 4-4　四个场景的表示选型",
        font_size=8.6,
    )

    h2("4.6　思考题")
    h3("（1）为什么 B 样条比单段高次 Bezier 更适合复杂造型？")
    body("单段 n 次 Bezier 有两个结构性缺陷。其一是全局影响：任一控制点 Pᵢ 的 Bernstein 基函数在整个 [0, 1] 上都非零，"
         "移动一个点会改变整条曲线，雕琢局部形状时非常难控制；其二是高次多项式的数值与设计问题：控制点一多，次数随之升高，"
         "求值与求导的计算量增大，且高次 Bernstein 基函数在中间区域相互接近，曲线对控制点的响应变得不直观，"
         "拼接多段时还要额外满足 C⁰/C¹ 连续性约束。")
    body("B 样条把曲线写成次数固定（通常三次）的分段多项式，Nᵢ,ₚ(u) 只在 p + 1 个节点区间内非零，因此移动一个控制点只影响"
         "局部 p 段；次数不随控制点数量增长，数值稳定；段与段之间的连续性由节点重数直接控制（重数每增加 1，连续性降低 1 级）。"
         "所以复杂造型可以用很多控制点拼出长曲线，同时保持局部可编辑、次数低、连续性可控。")

    h3("（2）点云怎样转换为可渲染表面？")
    body("点云只有位置（有时带法线与颜色），没有面，直接渲染只能得到离散点。转换为可渲染表面通常有三条路线："
         "① 表面重建——先估计法线，再用 Poisson 重建（求解指示函数的泊松方程，得到封闭网格）、Marching Cubes"
         "（把点云转成占据/距离场后提取等值面）或 Delaunay / Alpha Shapes、Ball Pivoting（直接连三角面）；"
         "② 点绘制——用点精灵或 splatting，把每个点按其屏幕足迹绘制成圆盘并做深度混合，配合法线做近似光照，"
         "适合 LOD 与实时预览；③ 隐式拟合——用 RBF、MLS 或神经网络拟合一个 SDF，再 ray marching 或提取网格。"
         "重建后一般还要做去噪、下采样、孔洞修补、网格简化与 UV 展开，才能进入常规渲染管线。")

    h2("4.7　小结")
    body("本实验用同一套相机与交互框架并排展示了六类表示：网格通过属性（位置、索引、法线）与着色方式控制外观；"
         "Bezier 曲线/曲面用少量控制点获得光滑参数形状；Chaikin 细分用翻倍的顶点换取 C¹ 光滑；点云与 SDF 分别代表"
         "“离散采样”和“连续函数”两种极端。诊断数据表明，判断网格缺陷必须同时看几何与参数化（UV 接缝会产生合法的重复顶点与边界边），"
         "而注入实验验证了绕序检测的有效性。表示方法没有绝对优劣，选型取决于数据来源、编辑需求与渲染预算。")


# ---------------------------------------------------------------- 实验五

def lab5():
    h1("实验五　光照、材质与 PBR 场景")

    h2("5.1　实验场景与截图")
    body("场景统一使用金色基色（#D8B25A）、同一组球体几何与相机；光照为两盏方向光（主光 + 青色轮廓光）与环境光，"
         "并提供 RoomEnvironment 经 PMREM 预过滤的环境贴图（PBR 与地面会采样，Lambert / Phong 材质不使用）。"
         "除色调映射对照图外，其余截图均在 ACES Filmic、曝光 1.0 下渲染。")

    figure("lab5-materials.png",
           "图 5-1　Lambert / Blinn-Phong / PBR 三种材质对照；中间球叠加 N（青）、L（黄）、V（绿）、H（粉）向量")
    body("三球基色、几何、光源与相机完全相同，只改变材质模型。左球 Lambert 只有漫反射，明暗随 n·l 平滑变化，没有高光；"
         "中球 Blinn-Phong 增加 shininess = 90 的白色高光，高光小而锐利，且不随视角改变颜色；右球为金属度 0.9、粗糙度 0.28 的 PBR 材质，"
         "高光来自 GGX 微表面分布与环境反射，亮斑更“碎”，球面能映出环境中的明暗结构，边缘还出现了环境反射造成的亮环。"
         "向量图中 V 指向相机，在屏幕投影中近似缩为一个点，因此绿色箭头只露出很短的一截，这是透视投影的正常结果。")

    figure("lab5-matrix.png",
           "图 5-2　5×5 金属度 / 粗糙度材质球矩阵：横向 metalness 0 → 1（步长 0.25），纵向 roughness 0.05 → 1")
    body("矩阵使用 MeshPhysicalMaterial + HDR 环境贴图（envMapIntensity = 1.2），基色统一为金色。观察到的规律：")
    bullet("从左到右金属度升高，球的漫反射底色逐渐消失，整体变暗；镜面反射逐渐被基色染色，高光由白色变为金色。")
    bullet("从上到下粗糙度升高，高光由锐利的小亮斑变为宽而暗的亮区，环境反射从“能看清环境结构”变为“均匀的模糊亮部”。")
    bullet("右上角（metalness = 1，roughness = 0.05）反射最强、明暗对比最大；左下角（metalness = 0，roughness = 1）最平、最接近纯漫反射。")
    bullet("中间几行说明金属度与粗糙度是两个独立维度：金属度决定“反射什么颜色、有没有漫反射”，粗糙度决定“反射多清晰、高光多宽”。")

    figure("lab5-tonemap.png",
           "图 5-3　同一 HDR 场景下的色调映射对照：Linear / Reinhard / ACES Filmic（每列独立校正宽高比）")
    body("场景中三个球的自发光强度为 6.0，远大于 1，属于典型 HDR 输入；三列只切换 renderer.toneMapping，曝光均为 1.0。"
         "Linear 列球心大片区域被直接截断为纯白，橙色到白色的过渡带很窄；Reinhard 列整体被压暗、偏灰黄，白点面积明显减小；"
         "ACES Filmic 列高光中心仍有层次，橙色→白色的肩部过渡最平滑，亮部细节保留最多。")

    figure("lab5-color.png",
           "图 5-4　颜色空间诊断：同一张颜色纹理，左球标记 SRGBColorSpace（正确），右球 NoColorSpace（按线性读取）")
    body("右球出现明显的整体提亮与饱和度下降：中高亮度区域发白、条纹对比变弱。原因是纹理中的 0.5 如果不做 sRGB→Linear 解码，"
         "会以 0.5 的线性值参与光照，输出时再编码到 sRGB 约为 0.735，等于把所有中间调整体抬高了一档。")

    h2("5.2　三种光照模型的公式与参数")
    body("Lambert 漫反射只描述入射能量随夹角余弦的衰减：")
    formula("L_d = k_d · I_i · max(0, n · l)")
    body("Blinn-Phong 在漫反射之外增加基于半程向量的镜面项，比原始 Phong 的反射向量形式更稳定：")
    formula("L_s = k_s · I_i · max(0, n · h)ˢ ,  h = (l + v) / |l + v|")
    body("PBR 使用 Cook-Torrance 微表面 BRDF，漫反射与镜面按能量守恒分配：")
    formula("f_r = k_d / π + (D(h) · F(v, h) · G(l, v, h)) / (4 (n · l)(n · v))")
    body("其中 D 为微表面法线分布（GGX），F 为菲涅耳项（Schlick 近似），G 为几何遮蔽项（Smith）：")
    formula("D_GGX(h) = α² / (π ((n · h)² (α² − 1) + 1)²) ,  α = roughness²")
    formula("F(v, h) = F₀ + (1 − F₀)(1 − v · h)⁵")
    formula("k_d = (1 − F)(1 − metalness)")
    body("环境光照（IBL）使用 split-sum 近似：预过滤环境贴图按粗糙度选择模糊层级，再乘一张 BRDF 积分查找表：")
    formula("∫ L_i(l) f(l, v)(n · l) dl ≈ PrefilteredEnv(r, roughness) × (F₀ · A + B)")

    table(
        ["参数", "出现位置", "物理 / 视觉意义", "本实验取值与观察"],
        [
            ["k_d / baseColor", "Lambert、PBR", "漫反射反照率（线性空间），决定物体的“固有色”", "金色；金属度升高后漫反射按 (1 − F)(1 − metalness) 衰减"],
            ["k_s / F₀", "Blinn-Phong、PBR", "镜面反射率；非金属约 0.04，金属取基色", "Blinn-Phong 用白色 ks；PBR 中金属球高光呈金色"],
            ["shininess s", "Blinn-Phong", "高光聚拢程度，越大高光越窄越亮（非物理参数）", "s = 90，高光小而锐利"],
            ["roughness", "PBR", "微表面斜率分布宽度，α = roughness²；0 为镜面，1 为完全粗糙", "0.05 → 1，高光由锐利小点变为宽暗亮区"],
            ["metalness", "PBR", "0 为电介质（有漫反射 + 约 4% 镜面），1 为导体（无漫反射、镜面染色）", "0 → 1，底色变暗、高光染色"],
            ["envMapIntensity", "PBR", "环境贴图对反射与间接光的缩放系数", "1.2，增强环境反射的可读性"],
            ["exposure", "渲染器", "曝光系数，对 HDR 线性值整体缩放", "1.0，三列保持一致以便比较"],
            ["normalScale", "法线贴图", "法线扰动的强度（实验六）", "1.0，避免过度凹凸"],
        ],
        widths=[3.0, 3.6, 7.0, 6.2],
        cap="表 5-1　光照与材质参数的物理 / 视觉意义",
        font_size=8.4,
    )

    h2("5.3　色调映射对照")
    table(
        ["模式", "映射关系", "高光处理", "暗部处理", "截图现象"],
        [
            ["Linear", "C′ = clamp(C, 0, 1)", "超过 1 直接截断", "保持不变", "球心大片纯白，橙色层次丢失"],
            ["Reinhard", "C′ = C / (1 + C)", "整体压缩，永不溢出", "被一并压暗", "整体偏灰黄，白点缩小，对比下降"],
            ["ACES Filmic", "分段拟合的 S 形曲线", "肩部平滑滚降，保留高光层次", "趾部轻微压暗，黑位更稳", "亮部过渡自然，仍能分辨橙色到白色"],
        ],
        widths=[2.8, 4.6, 4.4, 3.8, 5.2],
        cap="表 5-2　三种色调映射的对比",
        font_size=8.4,
    )
    body("从三个球的自发光强度 6.0 可以看出：Linear 只适合 LDR 内容；Reinhard 计算最便宜，但会把中间调整体拉灰；"
         "ACES Filmic 的 S 形曲线在高光端压缩、在中间调保持对比，是实时渲染中较通用的选择。工程上还应让色调映射与输出编码"
         "（OutputPass / sRGB 转换）成对出现，否则颜色会二次偏移。")

    h2("5.4　颜色空间诊断")
    body("sRGB 纹理的每个通道需要先解码到线性空间再参与光照，输出时再编码回 sRGB：")
    formula("C_lin = C_srgb / 12.92，当 C_srgb ≤ 0.04045")
    formula("C_lin = ((C_srgb + 0.055) / 1.055)^2.4，当 C_srgb > 0.04045")
    body("以中灰 0.5 为例：正确解码后为 0.214，参与光照后再编码回 0.5；若漏掉解码，0.5 被当作线性值，输出编码后约为 0.735。"
         "因此右球整体偏亮、饱和度下降、条纹对比变弱（图 5-4），这是“颜色纹理未标记 sRGB”最典型的症状。"
         "需要注意：颜色纹理用 sRGB，而法线、粗糙度、金属度等数据纹理必须保持线性（NoColorSpace），否则数据会被曲线扭曲。")

    h2("5.5　错误配置诊断记录")
    table(
        ["错误配置", "症状", "根因", "修复"],
        [
            ["法线反向 / 负缩放", "受光面变黑、背面反而发亮，明暗关系颠倒", "n·l 符号错误；负缩放使法线方向反转", "统一三角形绕序；对负缩放对象翻转法线或修正矩阵行列式"],
            ["光强单位不合理", "球面过曝、高光面积异常大，环境与直射光比例失衡", "方向光/点光强度过高，未按物理单位与距离衰减设置", "降低 intensity，点光使用 1/d² 衰减，配合 exposure 统一控制"],
            ["环境贴图缺失", "metalness = 1 的球几乎全黑，只剩很小的直射高光", "金属没有漫反射，缺少环境反射就没有可见颜色", "配置 RoomEnvironment / HDR 环境，经 PMREM 生成 environment"],
            ["颜色空间错误", "画面整体偏亮、发灰，饱和度与对比下降（图 5-4）", "颜色纹理未做 sRGB→Linear 解码", "设置 texture.colorSpace = SRGBColorSpace"],
            ["法线贴图按 sRGB 解码", "凹凸方向偏移、浮雕感失真、强度不对", "法线是向量数据，非线性编码会改变方向", "normalMap.colorSpace = NoColorSpace（见实验六）"],
        ],
        widths=[3.6, 5.4, 5.4, 5.4],
        cap="表 5-3　至少四种错误配置的症状、根因与修复",
        font_size=8.4,
    )

    h2("5.6　思考题")
    h3("（1）粗糙度为什么同时改变高光宽度和环境反射清晰度？")
    body("两者来自同一个物理量。PBR 把表面看成由大量朝向各异的微表面组成，粗糙度就是微表面法线分布的宽度（GGX 中 α = roughness²）。"
         "宏观上，镜面反射方向不再是一个方向，而是围绕反射方向的一个锥形分布：分布越宽，高光斑越大、峰值越低，这就是高光变宽变暗；"
         "同理，当用环境贴图做反射时，粗糙度越高，采样到的环境就越应该是一个大范围的加权平均，所以预过滤环境贴图会按粗糙度选择更模糊的"
         "Mip 层级（split-sum 近似），反射画面自然变模糊。二者不是两个独立效果，而是同一微表面分布在“直接光”和“环境光”两种照明下的表现。")

    h3("（2）金属表面为什么通常没有漫反射项？")
    body("漫反射来源于光进入介质内部、经多次散射后从表面附近射出的那部分能量。金属（导体）中存在大量自由电子，"
         "入射光在极薄的表层内就被自由电子反射或吸收，几乎不能进入内部再散射出来，所以没有漫反射，只有镜面反射。"
         "也正因为反射发生在金属内部，反射光会被材料的 F₀（即基色）染色，这就是金属高光呈金色、而电介质高光基本为白色的原因。"
         "在能量守恒的 PBR 中，这一点写成 k_d = (1 − F)(1 − metalness)：metalness = 1 时漫反射项直接为 0。")

    h2("5.7　小结")
    body("三种材质对照说明：Lambert 只保留余弦衰减，Blinn-Phong 用半程向量近似高光但参数非物理，Cook-Torrance 把高光拆成"
         "分布、菲涅耳、遮蔽三项，并用金属度/粗糙度两个直观参数控制。5×5 矩阵验证了金属度与粗糙度的独立性；色调映射对照说明"
         "HDR 结果必须经过合适的压缩曲线；颜色空间诊断说明“纹理是什么数据，就用什么色彩空间解码”是颜色正确的前提。")


# ---------------------------------------------------------------- 实验六

def lab6():
    h1("实验六　纹理采样与程序化着色器")

    h2("6.1　实验环境与测量方法")
    body("纹理实验区为 Three.js 场景，使用棋盘纹理（256×256）与程序化法线纹理（256×256）；程序化区为全屏 ShaderMaterial。"
         "性能数据在 Chrome（ANGLE，Intel UHD Graphics，Direct3D 11）上采集：全屏绘制 1280×720，每个采样点连续绘制 8 次"
         "（纹理项为 16 次）后调用 readPixels 强制 GPU 同步，取 30 个样本的中位数附近的平均值与 P95，单位为每趟绘制的毫秒数。"
         "该测量排除了 JavaScript 逻辑，但仍包含同步开销，绝对值受显卡与驱动影响，趋势与倍率更具参考价值。"
         "设备能力：MAX_TEXTURE_SIZE = 16384，MAX_TEXTURE_MAX_ANISOTROPY = 16。")

    h2("6.2　采样方式对照")
    figure("lab6-filter.png",
           "图 6-1　寻址与放大过滤对照：左上 Repeat + Linear，右上 Clamp，左下 MirroredRepeat，右下 Nearest")
    body("四个平面使用同一张 256×256 棋盘纹理、UV 缩放 2.5 倍。Repeat 在超出 [0, 1] 后从另一侧继续取样，形成连续平铺；"
         "Clamp 把超出部分钳制到边缘像素，于是右图出现明显的边缘拉伸条纹；MirroredRepeat 每次跨越边界镜像一次，"
         "因此能看到文字左右翻转；Nearest 只取最近 texel，放大后呈块状、无插值。四者的差异只在 UV 超出范围或放大时出现，"
         "这正是寻址模式与放大过滤的适用场景。")

    figure("lab6-mipmap.png",
           "图 6-2　MipMap 与各向异性过滤：左为 Linear、anisotropy 1、无 MipMap；右为 LinearMipmapLinear、anisotropy 16")
    body("两块 11×26 的平面铺在地面上，重复 4×18，向远处延伸。左块关闭 MipMap（generateMipmaps = false，minFilter = Linear），"
         "远处每个屏幕像素覆盖大量 texel，采样结果剧烈跳变，形成摩尔纹与高频闪烁；右块生成完整 Mip 链并开启 16× 各向异性过滤，"
         "远处棋盘稳定、层次清楚，近处也保持了斜向的清晰度。两者使用同一相机、同一光照与同一张纹理。")

    figure("lab6-normal.png",
           "图 6-3　法线贴图与 TBN 切线空间：左球启用程序化 normalMap，右球为原始光滑球；箭头为 T（红）/ B（绿）/ N（青）")
    body("法线贴图由高度场 h(x, y) = sin(0.09x)·cos(0.075y)·0.5 + sin(0.045(x+y))·0.35 + cos(0.06(x−y))·0.25 的中心差分生成，"
         "编码为 RGB = n·0.5 + 0.5，repeat 5×5，normalScale = 1.0，colorSpace = NoColorSpace。左球表面出现细密的凹凸明暗，"
         "右球只有几何法线，保持光滑。TBN 箭头画在球面一点：T 为切线、B 为副切线、N 为几何法线，法线贴图的方向就是在这组基下解释的。")

    figure("lab6-procedural.png",
           "图 6-4　程序化着色器：左为 6 层 fBm + 域扭曲火焰，右为圆/方框/线段 SDF 与 fwidth 抗锯齿")
    body("左侧用 6 层 value noise 叠加 fBm，并对坐标再做一次 fBm 域扭曲，uTime 驱动坐标滚动，形成流动的火焰；"
         "右侧用 sdCircle、sdBox、sdSegment 的 min 组合成图案，用 fwidth(d) 估计像素覆盖宽度，再用 smoothstep 生成"
         "与像素尺寸匹配的平滑边缘。两者都没有任何外部贴图，全部在片元着色器中计算。")

    h2("6.3　纹理参数与显存估算")
    table(
        ["实验", "纹理", "wrapS / wrapT", "过滤", "repeat", "其他参数"],
        [
            ["寻址与放大", "256² 棋盘", "Repeat / ClampToEdge / MirroredRepeat", "Linear 或 Nearest", "2.5 × 2.5", "无 MipMap，anisotropy 1"],
            ["MipMap 与各向异性", "256² 棋盘", "Repeat", "Linear vs LinearMipmapLinear", "4 × 18", "anisotropy 1 vs 16；左块关闭 MipMap"],
            ["法线贴图", "256² 程序化法线", "Repeat", "LinearMipmapLinear", "5 × 5", "normalScale 1.0；NoColorSpace"],
            ["程序化着色器", "无纹理", "—", "—", "—", "6 层 fBm；SDF + fwidth"],
        ],
        widths=[4.0, 3.6, 5.0, 4.4, 2.6, 5.2],
        cap="表 6-1　纹理采样实验参数",
        font_size=8.2,
    )
    body("显存估算：一张 W×H 的 RGBA8 纹理占 4WH 字节；若生成完整 Mip 链，总占用为几何级数")
    formula("4WH · (1 + 1/4 + 1/16 + …) = 4WH · 4/3 ≈ 5.33 WH 字节")
    body("以本实验的方图为例（MiB，1 MiB = 1048576 B）：")
    table(
        ["尺寸", "单层 RGBA8", "含完整 Mip 链", "相对 256²"],
        [
            ["256 × 256", "0.25 MiB", "0.33 MiB", "1×"],
            ["512 × 512", "1.00 MiB", "1.33 MiB", "4×"],
            ["1024 × 1024", "4.00 MiB", "5.33 MiB", "16×"],
            ["2048 × 2048", "16.00 MiB", "21.33 MiB", "64×"],
        ],
        widths=[4.2, 4.6, 4.6, 3.6],
        cap="表 6-2　RGBA8 纹理显存估算（含 Mip 链）",
        center_cols=[1, 2, 3],
    )
    body("尺寸每翻一倍，显存变 4 倍；Mip 链只增加约 33%。若改用 BC7 / ASTC 等压缩格式，通常可降到 1/4～1/6，"
         "但会引入块状压缩误差，法线贴图需要选择支持三通道的格式并控制质量。")

    h2("6.4　GLSL 核心代码")
    body("（1）value noise 与 6 层 fBm（节选自程序化着色器）：")
    code("""float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);          // 平滑插值
  float a = hash(i),        b = hash(i + vec2(1, 0));
  float c = hash(i + vec2(0, 1)), d = hash(i + vec2(1, 1));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) {
    v += a * noise(p);
    p = p * 2.03 + 11.7;                // 每层频率加倍、相位偏移
    a *= 0.5;                            // 振幅减半
  }
  return v;
}""")

    body("（2）SDF 组合与 fwidth 抗锯齿：")
    code("""float d = sdCircle(p, 0.62);
d = min(d, sdBox(p - vec2(-0.62, 0.38), vec2(0.42)));
d = min(d, sdSegment(p, vec2(0.35, -0.55), vec2(0.95, -0.15), 0.06));
float aa = fwidth(d) * 1.5;             // 当前像素覆盖的距离宽度
float fill = 1.0 - smoothstep(0.0, aa + 0.005, d);
float edge = smoothstep(0.055, 0.0, abs(d));""")

    body("（3）切线空间法线解码（Three.js 内置材质中等价于以下逻辑）：")
    code("""vec3 nTex = texture(normalMap, uv).xyz * 2.0 - 1.0;   // [0,1] → [-1,1]
vec3 n = normalize(T * nTex.x + B * nTex.y + N * nTex.z);
// T、B、N 为切线、副切线、几何法线构成的 TBN 基""")

    h2("6.5　性能数据")
    body("表 6-3 为同一全屏 fBm 着色器在不同 octave 数下的每趟绘制时间（1280×720，Intel UHD，8 次/样本）：")
    table(
        ["Octave 数", "平均 (ms)", "P95 (ms)", "相对 2 层", "每增加 2 层的增量"],
        [
            ["2", "0.725", "0.813", "100%", "—"],
            ["4", "1.155", "1.188", "159%", "+0.430 ms"],
            ["6", "1.696", "1.725", "234%", "+0.541 ms"],
            ["8", "2.218", "2.250", "306%", "+0.522 ms"],
        ],
        widths=[3.2, 3.4, 3.4, 3.4, 4.6],
        cap="表 6-3　fBm octave 数对帧时间的影响",
        center_cols=[0, 1, 2, 3, 4],
    )
    body("octave 数与耗时近似线性：每增加 2 层约增加 0.5 ms，8 层是 2 层的 3.06 倍。原因是每层都要做一次 4 次 hash、"
         "4 次 mix 的 value noise 采样，属于纯 ALU 开销，随层数线性增长。")

    table(
        ["变量", "设置", "平均 (ms)", "P95 (ms)", "结论"],
        [
            ["分辨率", "1600 × 900（6 层）", "1.695", "1.737", "像素数为 4× 时耗时约 3.75×，属于典型 fill-rate 受限"],
            ["分辨率", "800 × 450（6 层）", "0.452", "0.488", "降分辨率是最直接有效的优化手段"],
            ["纹理尺寸", "256²（16 次/样本）", "0.091", "0.100", "采样耗时几乎不变"],
            ["纹理尺寸", "512²", "0.091", "0.106", "几乎不变"],
            ["纹理尺寸", "1024²", "0.092", "0.113", "几乎不变"],
            ["纹理尺寸", "2048²", "0.096", "0.119", "略有上升，主要受缓存与带宽影响"],
        ],
        widths=[2.8, 5.4, 3.2, 3.2, 8.0],
        cap="表 6-4　分辨率与纹理尺寸对帧时间的影响",
        font_size=8.4,
        center_cols=[2, 3],
    )
    body("纹理尺寸从 256² 增大到 2048²，显存增加 64 倍，但单趟采样时间只从 0.091 ms 变为 0.096 ms。这说明在本场景中"
         "纹理采样不是瓶颈：Mip 链让远处采样落在低层，纹理缓存也能吸收大部分访问。纹理尺寸的主要代价是显存与带宽，"
         "而不是每像素的 ALU 时间；真正的像素成本来自 fBm 这类逐像素计算。")

    h2("6.6　着色器错误诊断")
    body("以下日志均为实验台实际编译输出（ANGLE / D3D11），未做修饰：")
    table(
        ["注入的错误", "实际日志（节选）", "结果", "根因与修复"],
        [
            ["vec2 赋值为 float", "ERROR: 0:4: '=' : dimension mismatch；cannot convert from 'highp float' to 'highp 2-component vector of float'",
             "编译失败，材质不显示或退回默认", "向量维度不匹配；补成 vec2(a) 或改正分量"],
            ["使用未声明的 uTime", "ERROR: 0:4: 'uTime' : undeclared identifier",
             "编译失败", "uniform 未在着色器声明或未由 JS 传入；声明 uniform float uTime 并绑定"],
            ["常量除以零", "WARNING: 0:4: '/' : Divide by zero during constant folding",
             "编译通过，结果为 inf", "常量折叠阶段即产生 inf，后续插值出现 NaN；用 max(denom, 1e-5) 保护"],
            ["normalize(vec3(0.0))（手工注入）", "无编译错误，画面出现黑色/白色像素块",
             "运行期 NaN", "零向量归一化；对长度做 max(length(v), 1e-6) 保护"],
            ["采样器绑定到未上传的纹理单元（手工注入）", "无编译错误，采样结果为黑色",
             "运行期错误", "纹理未 texImage2D 或 uniform1i 单元号错误；检查绑定与单元号"],
        ],
        widths=[4.0, 8.6, 3.6, 6.2],
        cap="表 6-5　着色器错误诊断记录",
        font_size=8.0,
    )
    body("诊断经验：编译期错误看 infoLog 的行号（0:4 表示着色器源码第 4 行），先查类型与声明；运行期异常优先怀疑"
         "除零、零向量归一化、pow 的负底数与纹理未绑定，可以临时把中间量直接输出为颜色，逐分量定位。")

    h2("6.7　画质与性能权衡")
    bullet("octave 数：4 → 6 层能明显改善火焰的细节层次，6 → 8 层的肉眼收益已经很小，而耗时增加约 31%。实时场景建议 4～6 层，"
           "或根据距离/屏幕占比动态减少层数。")
    bullet("纹理尺寸：按屏幕空间 texel 密度选尺寸，而不是“越大越好”。2048² 相对 256² 显存增加 64 倍、采样时间几乎不变；"
           "优先使用 MipMap、各向异性与压缩格式，而不是盲目提高分辨率。")
    bullet("MipMap 与各向异性：MipMap 用约 33% 的额外显存换取远处不闪烁；16× 各向异性主要改善掠射角下的清晰度，"
           "在集成显卡上可按设备能力降到 4×～8×。")
    bullet("程序化 vs 纹理：程序化着色器不占显存、分辨率无关、便于动画，但每像素 ALU 成本高且难以美术控制；"
           "纹理 ALU 便宜、可控，但占显存与带宽。常见做法是“程序化生成 + 烘焙成纹理”，兼顾两者。")

    h2("6.8　思考题")
    h3("（1）为什么法线贴图通常不能按 sRGB 解码？")
    body("sRGB 是为“人眼感知的颜色”设计的非线性编码，目的是在 8 位精度下更均匀地分配亮度。而法线贴图存的是向量分量："
         "x、y、z 先被映射到 [0, 1] 再写入纹理，它们之间是线性关系，没有任何感知含义。如果按 sRGB 解码，每个分量都会经过"
         "一条上凸/下凹的曲线，原本的 0.5（对应 0）会变成约 0.214，向量方向与长度都被改变：平坦区域不再对应 (0, 0, 1)，"
         "凹凸方向整体偏移，强度也无法按 normalScale 预期缩放。所以法线、粗糙度、金属度、AO 这类数据纹理必须使用线性空间"
         "（Three.js 中为 NoColorSpace），只有基色、自发光等“颜色”纹理才标记 SRGBColorSpace。")

    h3("（2）各向异性过滤主要改善哪类观察角度？")
    body("改善掠射角（视线与表面接近平行）下的清晰度。以地面为例，远处像素在纹理空间中的覆盖区域是一个沿视线方向被拉长的椭圆："
         "沿视线方向跨越很多 texel，垂直方向只跨越很少。各向同性过滤只能用正方形近似，按较长的一边选择 Mip 层级，结果垂直方向"
         "被过度模糊；各向异性过滤沿长轴取多个样本（2×、4×、8×、16×），在保持远处不闪烁的同时保留沿视线方向的细节。"
         "因此它主要改善地板、道路、跑道、墙面等大面积斜视表面的远处画质，对正对相机的表面几乎没有影响。")

    h2("6.9　小结")
    body("本实验把纹理采样拆成寻址、放大/缩小过滤、MipMap、各向异性四个可独立切换的维度，并用截图固定了每种配置的典型症状；"
         "法线贴图部分说明了 TBN 基与线性数据的重要性；程序化部分用 fBm 与 SDF 展示了完全不依赖纹理的着色方式。"
         "性能测量给出的结论是：像素着色器的 ALU 成本（octave 数）与分辨率是主要开销，纹理尺寸主要消耗显存而非采样时间，"
         "优化应按瓶颈分别处理。")


# ---------------------------------------------------------------- 主流程

doc = setup_document()
cover()
preface()
lab4()
lab5()
lab6()

doc.save(OUT)
print("saved:", OUT)
print("size:", os.path.getsize(OUT), "bytes")
