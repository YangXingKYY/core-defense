# -*- coding: utf-8 -*-
"""生成实验一至实验六的实验报告。"""

import os
from pathlib import Path
from docx import Document
from docx.shared import Pt, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml.ns import qn
from docx.oxml import OxmlElement

ROOT = Path(__file__).resolve().parent.parent
SHOTS = ROOT / "lab-shots"
OUT_DIR = ROOT / "lab-shots"

BODY = 10.5
GRAY = "595959"


def set_font(run, name="宋体", ascii_name="Times New Roman", size=BODY, bold=False, color=None):
    run.font.name = ascii_name
    run.font.size = Pt(size)
    run.font.bold = bold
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


def build_cover(doc):
    """在文档开头生成实验报告封面表格，替代旧的外部 template.docx。"""
    t = doc.add_table(rows=7, cols=6)
    t.style = "Table Grid"
    t.alignment = WD_TABLE_ALIGNMENT.CENTER
    t.autofit = False

    def put(r, c, text, bold=False):
        cell = t.cell(r, c)
        cell.text = ""
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run = p.add_run(text)
        set_font(run, size=10.5, bold=bold)
        return cell

    def span(r, c1, c2):
        return t.cell(r, c1).merge(t.cell(r, c2))

    put(0, 0, "实验名称", bold=True)
    span(0, 1, 2)                       # 实验名称值（fill_form -> rows[0].cells[1]）
    put(0, 3, "成绩", bold=True)
    span(0, 4, 5)
    put(1, 0, "学    院", bold=True)
    put(1, 3, "姓    名", bold=True)
    put(2, 0, "专    业", bold=True)
    put(2, 3, "学    号", bold=True)
    put(3, 0, "实验目的", bold=True)
    span(3, 1, 5)                       # 实验目的值（fill_form -> rows[3].cells[1]）
    put(4, 0, "实验仪器(或环境)", bold=True)
    span(4, 1, 5).text = (
        "桌面电脑1台，支持WebGL 2.0；Windows 10/11；Chrome或Edge浏览器；"
        "Node.js 18+、Vite、VS Code、Three.js；浏览器开发者工具。"
    )
    span(5, 0, 5).text = "实验简述(包括实验原理,实验过程,实验结果等)"
    span(6, 0, 5)                       # 实验简述值（fill_form -> rows[6].cells[0]）

    widths = [Cm(2.0), Cm(3.2), Cm(3.2), Cm(2.0), Cm(2.8), Cm(2.8)]
    for i, w in enumerate(widths):
        for r in range(7):
            t.cell(r, i).width = w
    return t


class Report:
    def __init__(self, filename, name, goals, summary):
        self.path = os.path.join(OUT_DIR, filename)
        self.doc = Document()
        build_cover(self.doc)
        self.fill_form(name, goals, summary)
        self.doc.add_page_break()

    def fill_form(self, name, goals, summary):
        t = self.doc.tables[0]
        c_name = t.rows[0].cells[1]
        c_name.text = ""
        p = c_name.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(name)
        set_font(r, size=12, bold=True)

        c_goal = t.rows[3].cells[1]
        c_goal.text = ""
        p = c_goal.paragraphs[0]
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.08
        for i, g in enumerate(goals):
            if i:
                p.add_run().add_break()
            r = p.add_run(f"{i + 1}. {g}")
            set_font(r, size=9)

        c_sum = t.rows[6].cells[0]
        c_sum.vertical_alignment = WD_ALIGN_VERTICAL.TOP
        c_sum.text = ""
        p = c_sum.paragraphs[0]
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.line_spacing = 1.08
        r = p.add_run(summary)
        set_font(r, size=9)

    def h1(self, text):
        p = self.doc.add_heading(level=1)
        p.paragraph_format.space_before = Pt(6)
        p.paragraph_format.space_after = Pt(8)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(text)
        set_font(r, name="黑体", ascii_name="Arial", size=15, bold=True, color="000000")

    def h2(self, text):
        p = self.doc.add_heading(level=2)
        p.paragraph_format.space_before = Pt(10)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(text)
        set_font(r, name="黑体", ascii_name="Arial", size=12, bold=True, color="000000")

    def h3(self, text):
        p = self.doc.add_heading(level=3)
        p.paragraph_format.space_before = Pt(6)
        p.paragraph_format.space_after = Pt(2)
        p.paragraph_format.keep_with_next = True
        r = p.add_run(text)
        set_font(r, name="黑体", ascii_name="Arial", size=10.5, bold=True, color="000000")

    def body(self, text, indent=True, size=BODY, bold_lead=None):
        p = self.doc.add_paragraph()
        pf = p.paragraph_format
        pf.space_before = Pt(0)
        pf.space_after = Pt(4)
        pf.line_spacing = 1.3
        if indent:
            pf.first_line_indent = Pt(21)
        if bold_lead:
            r = p.add_run(bold_lead)
            set_font(r, size=size, bold=True)
        r = p.add_run(text)
        set_font(r, size=size)
        return p

    def bullets(self, items, size=BODY):
        for item in items:
            p = self.doc.add_paragraph(style="List Bullet")
            p.paragraph_format.space_before = Pt(0)
            p.paragraph_format.space_after = Pt(2)
            p.paragraph_format.line_spacing = 1.25
            r = p.add_run(item)
            set_font(r, size=size)

    def caption(self, text, above=False):
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(7 if above else 2)
        p.paragraph_format.space_after = Pt(2 if above else 7)
        if above:
            p.paragraph_format.keep_with_next = True
        r = p.add_run(text)
        set_font(r, size=9, color=GRAY, bold=above)

    def fig(self, name, cap, width=15.2):
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(4)
        p.paragraph_format.space_after = Pt(0)
        p.paragraph_format.keep_with_next = True
        p.add_run().add_picture(os.path.join(SHOTS, name), width=Cm(width))
        self.caption(cap)

    def formula(self, text, size=11):
        p = self.doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(2)
        r = p.add_run(text)
        set_font(r, name="Cambria Math", ascii_name="Cambria Math", size=size)

    def code(self, text):
        p = self.doc.add_paragraph()
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(5)
        p.paragraph_format.left_indent = Cm(0.4)
        p.paragraph_format.line_spacing = 1.0
        shade_para(p, "F2F5F8")
        r = p.add_run(text)
        set_font(r, name="宋体", ascii_name="Consolas", size=8)

    def table(self, headers, rows, widths, cap=None, font_size=8.6, center_cols=None):
        if cap:
            self.caption(cap, above=True)
        total = sum(widths)
        widths = [w * 16.2 / total for w in widths]
        t = self.doc.add_table(rows=1, cols=len(headers))
        t.style = "Table Grid"
        t.alignment = WD_TABLE_ALIGNMENT.CENTER
        t.autofit = False
        trPr = t.rows[0]._tr.get_or_add_trPr()
        th = OxmlElement("w:tblHeader")
        th.set(qn("w:val"), "true")
        trPr.append(th)
        center_cols = center_cols or []
        for i, h in enumerate(headers):
            c = t.rows[0].cells[i]
            c.width = Cm(widths[i])
            c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
            c.text = ""
            p = c.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            p.paragraph_format.space_before = Pt(1)
            p.paragraph_format.space_after = Pt(1)
            p.paragraph_format.keep_with_next = True
            r = p.add_run(h)
            set_font(r, size=font_size, bold=True)
            shade(c, "DCE6F1")
        for row in rows:
            nr = t.add_row()
            nr._tr.get_or_add_trPr().append(OxmlElement("w:cantSplit"))
            for i, v in enumerate(row):
                c = nr.cells[i]
                c.width = Cm(widths[i])
                c.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
                c.text = ""
                p = c.paragraphs[0]
                p.alignment = WD_ALIGN_PARAGRAPH.CENTER if (i == 0 or i in center_cols) else WD_ALIGN_PARAGRAPH.LEFT
                p.paragraph_format.space_before = Pt(1)
                p.paragraph_format.space_after = Pt(1)
                p.paragraph_format.line_spacing = 1.1
                r = p.add_run(str(v))
                set_font(r, size=font_size)
        if len(t.rows) > 2:
            for c in t.rows[1].cells:
                for p in c.paragraphs:
                    p.paragraph_format.keep_with_next = True
        self.doc.add_paragraph().paragraph_format.space_after = Pt(1)

    def save(self):
        self.doc.save(self.path)
        return self.path


def env_table(r, extra=None):
    rows = [
        ["硬件", "桌面电脑 1 台，Intel UHD Graphics（集成显卡），支持 WebGL 2.0"],
        ["操作系统", "Windows 11"],
        ["浏览器", "Google Chrome（ANGLE / Direct3D 11）"],
        ["开发工具", "Node.js 18+、Vite 8、VS Code、Three.js r187"],
        ["调试工具", "Chrome DevTools（Console、Performance、Rendering）"],
    ]
    if extra:
        rows.extend(extra)
    r.table(["项目", "配置"], rows, [3.2, 13.0], cap="实验环境配置", font_size=8.8)


# =====================================================================
# 实验一
# =====================================================================

def lab1():
    r = Report(
        "计算机图形学实验一_实验报告.docx",
        "实验一  图形学环境与三维变换可视化",
        [
            "掌握 Vite、Three.js 与浏览器开发者工具构成的图形学开发环境。",
            "掌握 Scene、Camera、Renderer、Mesh 与渲染循环的基本组织方式。",
            "实现平移、旋转、缩放和 TRS 顺序切换，并可视化局部/世界坐标轴。",
            "用矩阵数值与三维画面相互验证变换结果。",
        ],
        "基于 Vite + Three.js r187 搭建交互实验台：以透视相机、网格地面与世界坐标轴构成基础场景；"
        "对同一物体分别按 M1 = T·R·S 与 M2 = R·T·S 合成模型矩阵并排显示，用矩阵面板记录同一点的世界坐标"
        "（|p1 − p2| = 0.77）；用 base→arm→forearm→hand 三级场景图验证局部变换沿父链传播，末端世界坐标"
        "由 getWorldPosition 实时读取；最后注入相机朝向、近裁剪面、零缩放、矩阵未更新、父子关系五类故障，"
        "记录现象、原因与修复方法。详见附页。",
    )

    r.h1("一、实验目的")
    for i, g in enumerate([
        "掌握 Vite、Three.js 与浏览器开发者工具构成的计算机图形学开发环境。",
        "掌握 Scene、Camera、Renderer、Mesh 和 Animation Loop 的基本组织方式。",
        "能够实现平移、旋转、缩放和 TRS 顺序切换，并可视化局部/世界坐标轴。",
        "能够用矩阵数值与三维画面相互验证变换结果。",
    ]):
        r.body(f"{i + 1}. {g}", indent=False)

    r.h1("二、实验类型与学时")
    r.body("本实验属于验证性与设计性实验，实验学时为 2 学时（90 分钟）。")

    r.h1("三、实验原理")
    r.body("齐次坐标把三维点写为 p = (x, y, z, 1)ᵀ，把方向写为 v = (x, y, z, 0)ᵀ；平移只作用于点，不作用于方向。")
    r.body("列向量约定下，模型变换写为 p_world = M · p_local，常用的 TRS 组合为：")
    r.formula("M = T · R · S")
    r.body("矩阵乘法从右向左执行，因此最右侧的 S 最先作用。交换乘法顺序会得到不同的矩阵：")
    r.formula("T · R · S ≠ R · T · S")
    r.body("层级场景图中，子节点的世界矩阵等于父节点世界矩阵乘以子节点局部矩阵：")
    r.formula("M_world(parent→child) = M_world(parent) · M_local(child)")
    r.body("渲染循环以 delta time 更新状态，再执行 renderer.render(scene, camera)，使运动速度与帧率解耦。")

    r.h1("四、实验环境")
    env_table(r)

    r.h1("五、实验过程")
    r.h2("5.1 创建项目与基础场景")
    r.body("使用 npm create vite@latest 创建 vanilla 模板项目，安装 three 后启动开发服务器。实验台由 labs/lab.html、"
           "src/labs/main.js 与 common.js 组成：createStage 负责创建 WebGLRenderer（pixelRatio = 1、ACES Filmic 色调映射、"
           "sRGB 输出）、PerspectiveCamera（fov 45，near 0.1，far 300）以及窗口尺寸变化时的自动更新；addGrid 与 AxesHelper "
           "提供世界网格与坐标轴；addLights 提供环境光与两盏方向光。")
    r.body("Three.js 的默认变换顺序是 T·R·S：object.position、object.quaternion、object.scale 分别构成平移、旋转、缩放，"
           "内部按 compose(position, quaternion, scale) 合成矩阵。实验中把 matrixAutoUpdate 设为 false，直接写入自建的 4×4 矩阵，"
           "以便精确控制乘法顺序。")

    r.h2("5.2 TRS 顺序对比")
    r.body("取 T = (1.0, 0.6, 0)、R 为绕 Y 轴 45°、S = (1.3, 0.7, 1.0)，在左右两个父节点下放置同一探针模型"
           "（1.2 × 0.7 × 0.5 的盒子 + 局部点 p = (0.9, 0.55, 0) 处的青色小球）。左侧写入 M1 = T·R·S，"
           "右侧写入 M2 = R·T·S，两侧都显示局部坐标轴。右侧固定面板同时打印两个矩阵的 4×4 数值、p 的世界坐标与两点距离。")
    r.h2("5.3 三级场景图")
    r.body("建立 base → arm → forearm → hand 四级节点（底座 + 三段机械臂），每级设置不同的绕 Y、绕 Z 局部旋转，并为每级添加"
           "AxesHelper。base 的 Y 旋转随时间按 0.45 + 0.55·sin(0.45t) 变化，arm、forearm、hand 自动继承；hand 的世界坐标由"
           "getWorldPosition 每帧读取并显示。")
    r.h2("5.4 故障注入")
    r.body("在同一基础场景上依次制造五类典型错误，观察画面并记录原因与修复方法：相机朝向错误、近裁剪面过大、缩放为 0、"
           "矩阵未更新、父子关系错误。每类故障通过 URL 参数切换，便于重复复现。")

    r.h1("六、实验结果")
    r.fig("lab1-trs.png", "图 1-1　TRS 顺序对比：左 M1 = T·R·S，右 M2 = R·T·S；右侧面板为实际矩阵与点坐标")
    r.body("矩阵面板记录：M1 的平移列为 (1.00, 0.60, 0.00)，M2 的平移列为 (0.71, 0.60, −0.71)；局部点 p 的世界坐标为 "
           "p1 = (1.83, 0.98, −0.83)、p2 = (1.53, 0.98, −1.53)，两点距离 0.77。两侧物体的位置、朝向和屏幕大小均不同。")
    r.table(
        ["量", "M1 = T·R·S", "M2 = R·T·S"],
        [
            ["矩阵平移列", "(1.00, 0.60, 0.00)", "(0.71, 0.60, −0.71)"],
            ["点 p 的世界坐标", "(1.83, 0.98, −0.83)", "(1.53, 0.98, −1.53)"],
            ["两点距离", "—", "0.77"],
        ],
        widths=[4.4, 7.0, 7.0],
        cap="表 2　两种顺序的矩阵与点坐标记录",
        center_cols=[1, 2],
    )

    r.fig("lab1-hierarchy.png", "图 1-2　三级父子场景图（base → arm → forearm → hand）与末端世界坐标")
    r.body("右侧面板某一帧读数为 hand 世界坐标 (−0.43, 2.74, −0.90)，平均帧时间约 12.8 ms（约 78 fps）。"
           "改变 base 的旋转时，arm、forearm、hand 同步移动，说明局部变换沿父链传播。")

    r.fig("lab1-fault-camera.png", "图 1-3　故障 1：相机朝向错误，lookAt 指向 (0, 30, 0)，画面只剩背景")
    r.fig("lab1-fault-near.png", "图 1-4　故障 2：near = 9，距离约 8 的几何被近平面裁掉，只剩远处网格")
    r.fig("lab1-fault-parent.png", "图 1-5　故障 5：小球未加入旋转的父节点，父物体转动时小球停在原点")

    r.table(
        ["故障", "现象", "原因", "修复"],
        [
            ["相机朝向错误", "物体完全消失，只剩背景", "lookAt 目标在视锥之外，观察矩阵朝向错误", "lookAt 指向物体包围盒中心"],
            ["近裁剪面过大", "近处物体被切开或整体消失", "near 大于物体到相机的距离", "near 取 0.1 左右，far 按场景范围设置"],
            ["缩放为 0", "物体不可见，但对象仍在场景中", "模型矩阵基向量长度为 0，三角形退化为零面积", "缩放分量避免为 0，用 visible 隐藏"],
            ["矩阵未更新", "面板数值已变，画面不动", "matrixAutoUpdate = false 且未调用 updateMatrix()", "手动 updateMatrix() 或恢复自动更新"],
            ["父子关系错误", "父物体旋转，小球留在原地", "child 未加入父级，不继承父矩阵", "parent.add(child)，保持局部坐标"],
        ],
        widths=[3.4, 4.6, 5.2, 5.4],
        cap="表 3　五类故障的现象、原因与修复",
        font_size=8.4,
    )

    r.h1("七、结果分析")
    r.body("TRS 顺序的差异可以完全由矩阵解释：M1 = T·R·S 的平移列就是 T；M2 = R·T·S 的平移列是 R·T，"
           "原来沿 x 的 1.0 平移被 45° 旋转分解到 x、z 两个方向，所以右边物体向左后方移动，屏幕尺寸也随之变小。"
           "两侧矩阵的左上 3×3 部分相同（都是 R·S），说明旋转和缩放的组合没有变化，差别只出现在平移列。")
    r.body("层级场景图中，hand 的世界矩阵为 M(base)·M(arm)·M(forearm)·M(hand)。base 的旋转出现在最左侧，"
           "因此会同时旋转所有后代的局部坐标轴和位移，这就是“局部变换沿父链传播”的矩阵形式。")
    r.body("五类故障分别对应矩阵、相机、裁剪和场景图四个环节：相机与裁剪问题表现为“物体消失”，"
           "矩阵与父子问题表现为“物体位置不对”。排查时先看 transform 面板数值是否与画面一致，再检查矩阵是否已更新、"
           "对象是否挂在正确的父节点下。")

    r.h1("八、实验小结")
    r.body("本实验完成了可环视、可缩放的 Three.js 场景，实现了 TRS 数值控制与两种变换顺序切换，并用矩阵面板记录了点坐标；"
           "三级机械臂验证了场景图的矩阵传播，故障注入覆盖了相机、裁剪、缩放、矩阵更新和父子关系五类问题。")
    r.body("实验数据表明：同一组 T、R、S 仅改变乘法顺序就会让点移动 0.77 个单位；矩阵数值与三维画面可以一一对应，"
           "这是后续学习模型变换、法线变换和蒙皮动画的基础。")

    r.h1("九、思考题")
    r.h3("（1）为什么非均匀缩放后的法线不能直接乘模型矩阵？")
    r.body("法线描述的是表面的朝向，它必须始终垂直于表面。设切向量 t 经模型矩阵 M 变为 M·t，法线 n 若也直接用 M 变换，"
           "则 (M·n)·(M·t) ≠ 0（非均匀缩放会破坏垂直关系）。正确的法线变换矩阵是模型矩阵的逆转置：")
    r.formula("n′ = normalize((M⁻¹)ᵀ · n)")
    r.body("对于均匀缩放，M 的缩放因子是标量，逆转置只差一个比例，归一化后与 M 相同；对于非均匀缩放或含切变的矩阵，"
           "必须使用逆转置，否则光照方向会偏。Three.js 在法线变换中使用的就是 normalMatrix = (M⁻¹)ᵀ 的 3×3 部分。")
    r.h3("（2）父节点负缩放会怎样影响正反面？")
    r.body("负缩放使模型矩阵的行列式为负，三角形的绕序被翻转：原本逆时针的正面变成顺时针，开启背面剔除后"
           "会看到物体的“内壁”，光照也会因为法线方向反转而变暗或发黑。负缩放还会让子节点的局部坐标轴镜像，"
           "影响位移与旋转的直观方向。修复方式包括：统一修正绕序或材质 side、对负缩放对象翻转法线，"
           "以及在导入模型时避免使用负缩放，改为镜像几何后重新计算法线。")

    return r.save()


# =====================================================================
# 实验二
# =====================================================================

def lab2():
    r = Report(
        "计算机图形学实验二_实验报告.docx",
        "实验二  WebGL 渲染管线交互分析",
        [
            "掌握 WebGL 上下文、缓冲区、顶点属性、着色器和绘制调用的基本使用。",
            "能够追踪顶点从 JavaScript 数据到片元输出的完整数据流。",
            "能够交互验证图元模式、属性插值、深度测试、面剔除和透明混合。",
            "能够根据编译日志、状态面板和异常画面定位典型渲染错误。",
        ],
        "使用原生 WebGL 2.0 建立独立画布与状态面板：按 position.xyz + color.rgb 交错存储顶点，stride 24 B、"
        "offset 0/12，自行编写顶点/片元着色器；用同一组顶点分别以 POINTS、LINES、TRIANGLES 绘制，"
        "并对照深度测试、面剔除与透明混合的开启顺序；界面显示顶点数、三角形数、绘制调用与 GL 能力；"
        "最后注入 stride 错误、着色器类型错误、顶点越界三类故障，记录真实编译日志与画面特征。详见附页。",
    )

    r.h1("一、实验目的")
    for i, g in enumerate([
        "掌握 WebGL 上下文、缓冲区、顶点属性、着色器和绘制调用的基本使用。",
        "能够追踪顶点从 JavaScript 数据到片元输出的完整数据流。",
        "能够交互验证图元模式、属性插值、深度测试、面剔除和透明混合。",
        "能够根据编译日志、状态面板和异常画面定位典型渲染错误。",
    ]):
        r.body(f"{i + 1}. {g}", indent=False)

    r.h1("二、实验类型与学时")
    r.body("本实验属于验证性与分析性实验，实验学时为 2 学时（90 分钟）。")

    r.h1("三、实验原理")
    r.body("顶点缓冲保存属性数据，vertexAttribPointer 用 size、type、normalized、stride、offset 描述 GPU 如何解释字节序列。"
           "本实验每个顶点为 3 个 float 位置 + 3 个 float 颜色，共 24 B；位置 offset 为 0，颜色 offset 为 12。")
    r.body("顶点着色器输出裁剪空间位置 gl_Position；经过图元装配、裁剪、透视除法和光栅化后生成片元。"
           "三角形内部属性由重心坐标插值：")
    r.formula("a(P) = λ₀a₀ + λ₁a₁ + λ₂a₂，  λ₀ + λ₁ + λ₂ = 1")
    r.body("片元写入前按配置执行深度、模板、混合等测试。透明物体通常关闭深度写入，并按距离由远到近绘制。")

    r.h1("四、实验环境")
    env_table(r, [["图形能力", "MAX_VERTEX_ATTRIBS = 16，MAX_TEXTURE_SIZE = 16384，MAX_TEXTURE_MAX_ANISOTROPY = 16"]])

    r.h1("五、实验过程")
    r.h2("5.1 初始化 WebGL 2.0 上下文")
    r.body("从 canvas 获取 webgl2 上下文，设置 canvas 绘制缓冲为 1600×900，查询 MAX_VERTEX_ATTRIBS 与 MAX_TEXTURE_SIZE "
           "并显示在状态面板。开启 SCISSOR_TEST，用 viewport/scissor 把画布分成多个独立视口，便于并排对照。")
    r.h2("5.2 准备交错顶点数据与着色器")
    r.body("顶点数组按 position.xyz、color.rgb 交错存放，每个顶点 24 B。VAO 中配置两个属性指针：aPos 为 3 个 float、"
           "offset 0，aColor 为 3 个 float、offset 12。顶点着色器把位置乘以 uAspect 与 uScale 后写入 gl_Position，"
           "并把颜色传给片元着色器；片元着色器输出 vec4(vColor, uAlpha)。")
    r.code("""#version 300 es
in vec3 aPos;
in vec3 aColor;
uniform float uAspect;
uniform float uScale;
uniform float uAlpha;
out vec3 vColor;
void main() {
  vColor = aColor;
  gl_Position = vec4(aPos.x * uAspect * uScale, aPos.y * uScale, aPos.z, 1.0);
  gl_PointSize = 18.0;
}""")
    r.h2("5.3 三种图元模式")
    r.body("同一 VAO、同一组 3 个顶点，分别调用 drawArrays(POINTS, 0, 3)、drawArrays(LINES, 0, 3) 与 "
           "drawArrays(TRIANGLES, 0, 3)，三个视口并排显示。")
    r.h2("5.4 深度测试与面剔除")
    r.body("构造两个相交三角形 A、B，A 的 z = +0.2、B 的 z = −0.2（B 更近），两列先关/开深度测试，"
           "另外两列开启背面/正面剔除。A 为逆时针绕序，B 为顺时针绕序，因此开启剔除后只会保留其中一个。")
    r.h2("5.5 透明混合")
    r.body("把 α 设为 0.55，比较三种配置：不混合；混合且开启深度写入；混合、关闭深度写入并按远→近绘制。")
    r.h2("5.6 故障注入")
    r.body("分别注入 stride = 12 B（颜色被当作位置）、片元着色器中 vec2 = float 的类型错误、"
           "以及从缓冲外开始绘制（start = 12）。记录 gl.getShaderInfoLog 与 gl.getError 的真实返回值。")

    r.h1("六、实验结果")
    r.fig("lab2-modes.png", "图 2-1　同一组顶点的 POINTS / LINES / TRIANGLES 三种绘制模式")
    r.fig("lab2-depth.png", "图 2-2　深度测试与面剔除四列对照：关深度、开深度、背面剔除、正面剔除")
    r.fig("lab2-blend.png", "图 2-3　透明混合：不混合、混合 + 深度写入、混合 + 关闭深度写入")
    r.fig("lab2-faults.png", "图 2-4　故障注入与真实着色器日志：stride 12 B、vec2 = float、顶点越界读取")
    r.fig("lab2-pipeline.png", "图 2-5　从顶点数组到帧缓冲的 WebGL 2.0 渲染管线流程", width=15.6)

    r.table(
        ["视口配置", "顶点数", "三角形数", "绘制调用", "结果"],
        [
            ["POINTS", "3", "0", "1", "三个顶点，点大小 18 px"],
            ["LINES", "3", "0", "1", "两两配对成 1 条线段，第 3 个顶点被忽略"],
            ["TRIANGLES", "3", "1", "1", "一个三角形，顶点颜色按重心坐标插值"],
            ["深度/剔除场景", "6", "2", "8（四视口）", "深度开启后近处蓝色正确遮挡远处橙色"],
        ],
        widths=[4.2, 3.0, 3.2, 3.6, 7.6],
        cap="表 1　图元模式与绘制调用统计",
        center_cols=[1, 2, 3],
    )

    r.table(
        ["注入的错误", "实际日志 / 返回值", "画面特征", "根因与修复"],
        [
            ["stride = 12 B", "无编译错误；几何被拉成斜片", "位置与颜色错位，三角形形变", "步长应为 24 B；恢复 size=3, offset 0/12"],
            ["vec2 赋值为 float", "ERROR: 0:4: '=' : dimension mismatch；cannot convert from 'highp float' to 'highp 2-component vector of float'", "程序链接失败，画面只剩清屏色", "向量维度不匹配；补成 vec2(a)"],
            ["从缓冲外取顶点", "gl.getError() = NO_ERROR；Chrome 的 robust access 把越界读取置为 0", "三角形退化，无可见几何", "检查 start/count 是否落在缓冲范围内"],
        ],
        widths=[3.4, 8.4, 4.6, 5.2],
        cap="表 2　故障注入记录（日志为实际返回值）",
        font_size=8.2,
    )

    r.h1("七、结果分析")
    r.body("三种图元模式说明 drawArrays 的顶点消费规则不同：POINTS 每个顶点独立成点，LINES 每两个顶点成一条线段，"
           "TRIANGLES 每三个顶点组成一个面。顶点颜色在三角形内部按重心坐标插值，因此图 2-1 右列出现从橙到蓝的连续渐变。")
    r.body("深度测试解决的是“谁遮挡谁”，与绘制顺序无关；关闭深度测试时后绘制的橙色覆盖了更近的蓝色。"
           "面剔除则依据三角形绕序判断正反面：A 为逆时针、B 为顺时针，剔除背面时 B 消失，剔除正面时 A 消失。")
    r.body("透明混合是顺序相关的：混合只做颜色加权，不改变片元是否通过深度测试。开启深度写入时，先画的近处物体"
           "会挡住后面本应透出来的远处物体，交界处出现硬边；关闭深度写入并按远→近绘制，两个三角形才能正确叠加。")
    r.body("三类故障对应三个不同层面：stride 属于顶点属性解释错误，类型错误属于着色器编译期错误，越界读取属于绘制参数错误。"
           "值得注意的是，Chrome 对越界顶点采用 robust access（返回 0）而不是抛出 GL 错误，这类“静默错误”只能靠"
           "检查 start/count 与缓冲大小来发现。")

    r.h1("八、实验小结")
    r.body("本实验用原生 WebGL 2.0 完成了从顶点数组、VBO/VAO、着色器、图元装配、光栅化到深度/混合的完整链路验证，"
           "并给出了三种图元、深度/剔除、透明混合的对照截图与真实故障日志。实验说明：图形管线的每个阶段都有明确的输入输出，"
           "定位渲染错误时应先判断问题属于数据、着色器、状态还是绘制参数。")

    r.h1("九、思考题")
    r.h3("（1）为什么透明物体即使开启深度测试仍常常需要排序？")
    r.body("深度测试只决定片元是否被保留，它假定片元是不透明的：先画的近处物体写入深度后，后面的远处物体直接被丢弃，"
           "根本不会参与混合。透明物体需要让后面的颜色透出来，因此通常关闭深度写入，再按远→近的顺序绘制，"
           "让每次混合都按正确的前后关系叠加。若顺序错误，混合结果会依赖绘制顺序，出现颜色偏差或硬边。")
    r.h3("（2）透视插值与屏幕线性插值有何差别？")
    r.body("屏幕线性插值直接按屏幕空间的重心坐标对属性加权，忽略了透视投影造成的深度差异；透视校正插值则先对属性除以 w，"
           "在屏幕空间线性插值后再除以插值后的 1/w。两者在正对相机的小三角形上差别很小，但在大三角形或强透视场景中，"
           "屏幕线性插值会让纹理和颜色出现明显扭曲。GPU 默认使用透视校正插值，正是为了还原三维空间中的线性关系。")

    return r.save()


# =====================================================================
# 实验三
# =====================================================================

def lab3():
    r = Report(
        "计算机图形学实验三_实验报告.docx",
        "实验三  相机、投影与场景图",
        [
            "掌握观察矩阵、正交投影矩阵和透视投影矩阵的构造与参数含义。",
            "能够可视化相机坐标系、视锥体、裁剪范围和局部/世界矩阵。",
            "能够实现正交/透视相机切换、屏幕坐标反投影和对象拾取。",
            "能够分析近远裁剪面配置对裁剪和深度精度的影响。",
        ],
        "搭建包含三级机器人和 10 个可拾取物体的场景：主视口使用 PerspectiveCamera，辅助视口使用 OrthographicCamera "
        "并叠加 CameraHelper 显示主相机视锥；用三个等大立方体比较透视/正交投影的屏幕像素高度（174/97/67 px 对 "
        "171/171/171 px）；用相距 1 mm 的两平面在 near = 0.01 与 1.0 下复现 Z-fighting；最后由固定 NDC 构造射线，"
        "拾取 OBJ-03 并显示距离、交点、面索引与 UV。详见附页。",
    )

    r.h1("一、实验目的")
    for i, g in enumerate([
        "掌握观察矩阵、正交投影矩阵和透视投影矩阵的构造与参数含义。",
        "能够可视化相机坐标系、视锥体、裁剪范围和局部/世界矩阵。",
        "能够实现正交/透视相机切换、屏幕坐标反投影和对象拾取。",
        "能够分析近远裁剪面配置对裁剪和深度精度的影响。",
    ]):
        r.body(f"{i + 1}. {g}", indent=False)

    r.h1("二、实验类型与学时")
    r.body("本实验属于验证性与设计性实验，实验学时为 2 学时（90 分钟）。")

    r.h1("三、实验原理")
    r.body("观察矩阵 V 是相机世界变换 C 的逆矩阵，把世界坐标变换到相机坐标：")
    r.formula("V = C⁻¹")
    r.body("完整变换链路为：")
    r.formula("p_clip = P · V · M · p_local，  p_ndc = p_clip / p_clip.w")
    r.body("透视投影由 fov、aspect、near、far 决定；正交投影由 left/right/top/bottom/near/far 决定，物体屏幕尺寸与距离无关。"
           "近裁剪面过小会显著浪费深度缓冲精度，深度分辨率近似为：")
    r.formula("Δz ≈ z² (1/near − 1/far) / 2²⁴")
    r.body("屏幕拾取先把像素映射为 NDC，再反投影近平面与远平面上的点，两点确定世界空间射线；"
           "射线与三角形求交后按距离取最近命中。")

    r.h1("四、实验环境")
    env_table(r)

    r.h1("五、实验过程")
    r.h2("5.1 多对象与层级场景")
    r.body("场景中心放置 base → arm → forearm → hand 三级机器人，外围半径 6.2 的圆周上均匀放置 10 个不同几何体的"
           "可拾取对象，命名为 OBJ-01 至 OBJ-10；每个对象使用不同的颜色与形状，便于在拾取结果中区分。")
    r.h2("5.2 双相机与双视口")
    r.body("主相机为 PerspectiveCamera（fov 50，near 0.1，far 300），位置 (9, 7.5, 13)；辅助相机为 OrthographicCamera，"
           "位于 (26, 9, 6) 侧视，size ±14。主视口占画布左侧 2/3，辅助视口占右侧 1/3，分别 setViewport/setScissor 并独立设置宽高比。"
           "主相机的 CameraHelper 放在 layer 1，辅助相机启用 layer 1，因此主视口不显示视锥线框。")
    r.h2("5.3 投影方式对比")
    r.body("三个 1.6 m 的立方体分别放在距离相机 10 m、18 m、26 m 处，x 方向错开 1.75 m，避免互相遮挡。"
           "用同一相机位置与朝向分别渲染透视与正交两个视口，并用 project() 把立方体顶部/底部投影到 NDC，"
           "换算成 900 px 高的屏幕像素高度。")
    r.h2("5.4 深度精度与 Z-fighting")
    r.body("两个 40 m × 25 m 的平面相距 1 mm，位于 20 m 处并倾斜放置，使深度值随像素变化。左视口 near = 0.01，"
           "右视口 near = 1.0，far 均为 1000；按 24 位深度缓冲计算分辨率：near = 0.01 时约 2.38 mm，near = 1.0 时约 0.024 mm。"
           "前者小于 1 mm 的间距，应出现 Z-fighting；后者远小于间距，应正常遮挡。")
    r.h2("5.5 屏幕射线拾取")
    r.body("把 OBJ-03 的世界坐标投影到 NDC，再以该 NDC 构造 Raycaster，确保射线命中目标；显示黄色射线、白色交点标记，"
           "并在面板中输出对象名、距离、世界交点、法线、面索引与 UV。")

    r.h1("六、实验结果")
    r.fig("lab3-dual.png", "图 3-1　双视口：左侧透视主视图，右侧正交侧视图叠加主相机视锥")
    r.fig("lab3-projection.png", "图 3-2　透视与正交投影对照：三个等大立方体位于 10 m / 18 m / 26 m")
    r.fig("lab3-depth.png", "图 3-3　深度精度对照：左 near = 0.01（Z-fighting），右 near = 1.0（稳定）")
    r.fig("lab3-picking.png", "图 3-4　屏幕射线拾取 OBJ-03，黄色为射线，白色为交点")

    r.table(
        ["距离", "透视高度（px）", "正交高度（px）"],
        [
            ["10 m", "174", "171"],
            ["18 m", "97", "171"],
            ["26 m", "67", "171"],
        ],
        widths=[4.0, 6.0, 6.0],
        cap="表 1　投影后的屏幕像素高度（1600×900，fov 45）",
        center_cols=[0, 1, 2],
    )

    r.table(
        ["near", "20 m 处深度分辨率", "1 mm 间距的结果"],
        [
            ["0.01", "2.38 mm", "1 mm < 2.38 mm，出现 Z-fighting 色带"],
            ["1.00", "0.024 mm", "1 mm 远大于分辨率，前后关系稳定"],
        ],
        widths=[3.4, 6.6, 6.4],
        cap="表 2　近裁剪面与深度精度（far = 1000，24 位深度）",
        center_cols=[0, 1],
    )

    r.table(
        ["字段", "拾取结果"],
        [
            ["对象", "OBJ-03（粉色圆锥）"],
            ["距离", "11.224"],
            ["世界交点", "(2.05, 2.10, 6.03)"],
            ["法线", "(0.62, 0.48, 0.62)"],
            ["面索引", "2"],
            ["UV", "(0.140, 0.616)"],
        ],
        widths=[4.0, 12.0],
        cap="表 3　射线拾取的交点信息",
        center_cols=[1],
    )

    r.h1("七、结果分析")
    r.body("透视投影的屏幕高度与距离近似成反比：10 m 处 174 px、18 m 处 97 px、26 m 处 67 px；正交投影三者均为 171 px，"
           "与距离无关。这说明 fov 固定的透视相机存在“近大远小”，而正交相机适合工程制图与俯视图。")
    r.body("深度精度由投影矩阵的非线性分布决定：near 越小，深度值在近处变化越剧烈，远处可用的量化级数越少。"
           "near = 0.01 时 20 m 处的分辨率约 2.38 mm，已经大于 1 mm 的平面间距，两个平面的深度值被量化到同一层，"
           "出现交替色带；near = 1.0 时分辨率约 0.024 mm，远小于间距，遮挡关系稳定。")
    r.body("拾取时先用 project() 把世界点变为 NDC，再交给 setFromCamera 构造射线；命中信息中的 faceIndex 与 UV "
           "来自三角面数据，可用于贴花、编辑或拾取高亮。需要注意，拾取前必须确保场景矩阵已更新，否则对象仍处于单位矩阵位置，"
           "射线会全部落空——这也是本实验调试时实际遇到并修复的问题。")

    r.h1("八、实验小结")
    r.body("本实验完成了双视口、透视/正交切换、相机参数与视锥可视化、深度精度对照和屏幕射线拾取。"
           "实验结果与矩阵公式一致：投影方式决定屏幕尺寸与距离的关系，near/far 决定深度精度，"
           "拾取则是投影与反投影的逆过程。")

    r.h1("九、思考题")
    r.h3("（1）为何观察矩阵不是相机的世界矩阵？")
    r.body("相机世界矩阵 C 描述相机在 world 中的位置和朝向，把相机局部坐标变换到世界坐标；观察矩阵要做相反的事，"
           "把世界坐标变换到相机坐标，因此 V = C⁻¹。若直接把 C 当作观察矩阵，物体会以相机为中心被反向变换，"
           "画面位置与朝向都会错误。")
    r.h3("（2）near 越小为何不一定越好？")
    r.body("透视深度在近平面附近变化最快，深度缓冲的精度按 1/z 分布。near 很小时，大量量化级数被分配给近处几厘米的范围，"
           "远处可用的级数急剧减少，导致远处大面积出现 Z-fighting。near 应在不裁剪场景的前提下尽量大，"
           "并结合 far 控制深度范围；必要时使用对数深度缓冲或分块渲染。")

    return r.save()


# =====================================================================
# 实验四
# =====================================================================

def lab4():
    r = Report(
        "计算机图形学实验四_实验报告.docx",
        "实验四  三维模型表示综合可视化",
        [
            "掌握多边形网格、参数曲线曲面、细分曲面、点云、隐式曲面与实体表示的核心思想。",
            "能够交互编辑网格顶点、法线和拓扑信息，并识别常见网格缺陷。",
            "能够实现 Bezier 和 B 样条曲线、Bezier 曲面及基础细分规则的可视化。",
            "能够从表达能力、精度、存储、编辑和渲染成本比较三维表示方法。",
        ],
        "在统一的 Three.js 实验台中实现网格、Bezier 曲线、Bezier 曲面、Chaikin 细分、点云、隐式/CSG 六类视图："
        "对 3381/6400 与 513/896 两套网格做退化、重复顶点、边界边、非流形边与绕序检查（焊接后顶点 3200/448，"
        "边界边归零，确认 360/128 条边界边来自 UV 接缝）；记录 t = 0.45 的 de Casteljau 中间点；"
        "完成 4×4 张量积曲面、7→112 顶点细分、3000/30000 点点云与 96 步 ray marching 的 SDF/CSG 组合，"
        "并给出六类表示的对比与选型。详见附页。",
    )

    r.h1("一、实验目的")
    for i, g in enumerate([
        "掌握多边形网格、参数曲线曲面、细分曲面、点云、隐式曲面与实体表示的核心思想。",
        "能够交互编辑网格顶点、法线和拓扑信息，并识别常见网格缺陷。",
        "能够实现 Bezier 和 B 样条曲线、Bezier 曲面及基础细分规则的可视化。",
        "能够从表达能力、精度、存储、编辑和渲染成本比较三维表示方法。",
    ]):
        r.body(f"{i + 1}. {g}", indent=False)

    r.h1("二、实验类型与学时")
    r.body("本实验属于综合性与设计性实验，实验学时为 2 学时（90 分钟）。")

    r.h1("三、实验原理")
    r.body("三角网格用 position、index 等离散属性近似表面，拓扑决定顶点、边和面的邻接关系。"
           "n 次 Bezier 曲线的 Bernstein 形式为：")
    r.formula("B(t) = Σᵢ₌₀ⁿ C(n, i)(1 − t)ⁿ⁻ⁱ tⁱ Pᵢ，  t ∈ [0, 1]")
    r.body("de Casteljau 算法用反复线性插值求值，数值更稳定：")
    r.formula("Pᵢ⁰ = Pᵢ；  Pᵢʳ = (1 − t)Pᵢʳ⁻¹ + tPᵢ₊₁ʳ⁻¹；  B(t) = P₀ⁿ")
    r.body("B 样条把曲线写成分段多项式，第 i 个基函数只在 p + 1 个节点区间内非零，具有局部支撑：")
    r.formula("C(u) = Σᵢ Nᵢ,ₚ(u) Pᵢ")
    r.body("4×4 控制点的张量积 Bezier 曲面为：")
    r.formula("S(u, v) = Σᵢ₌₀³ Σⱼ₌₀³ Bᵢ³(u) Bⱼ³(v) Pᵢⱼ")
    r.body("隐式曲面用 F(x, y, z) = 0 或 SDF d(p) = 0 表示，CSG 用并、交、差组合实体；"
           "本实验用多项式 smin 实现平滑并集，再用 max(d, −d_sub) 实现差集。")

    r.h1("四、实验环境")
    env_table(r)

    r.h1("五、实验过程")
    r.h2("5.1 六类视图实验台")
    r.body("实验台由 labs/lab.html 与 src/labs/lab4.js 组成，通过 URL 参数 view 切换六个视图，统一透视相机、"
           "网格地面与深色背景；每幅画面左上角显示实验类型和关键参数，左下角为图例。")
    r.h2("5.2 网格属性与着色方式")
    r.body("左球使用 TorusKnotGeometry(0.95, 0.3, 160, 20)，顶点法线由几何体生成并归一化，三角形共享顶点法线，"
           "光照连续；右球使用 TorusKnotGeometry(0.95, 0.3, 56, 8) 并开启 flatShading，每个三角形使用独立面法线。"
           "两球叠加线框与顶点显示，黄色箭头为抽样顶点的法线方向。")
    r.h2("5.3 网格诊断")
    r.body("用离线脚本读取 position 与 index，逐三角形检查退化（叉积模长 < 10⁻¹²）、位置重复顶点、边界边、"
           "非流形边、绕序不一致边与法线长度；随后把前 10 个三角形的绕序翻转，验证检测器有效性。")
    r.h2("5.4 Bezier 曲线、曲面与细分")
    r.body("Bezier 曲线取 4 个控制点，按 t = i/160 采样 161 个点，并用 Catmull-Rom 管状网格渲染；在 t = 0.45 处绘制"
           "第一层 Q0–Q2、第二层 R0–R1 和最终点 B(0.45)。曲面用 4×4 控制网，按 28×28 采样生成 841 个顶点、1568 个三角形，"
           "并绘制 u/v 等参线。细分对 7 顶点闭合折线执行 4 次 Chaikin 切角，每级显示顶点数与形态。")
    r.h2("5.5 点云与隐式曲面")
    r.body("点云用 Fibonacci 球面分布生成 3000/30000 个点，颜色按高度映射。隐式视图为全屏 ShaderMaterial："
           "球（r = 0.72）与立方体（半边长 0.62）用 k = 0.28 的 smin 平滑并集，再减去 r = 0.34 的小球形成空腔；"
           "每个像素沿射线迭代 96 次，命中阈值 0.001，法线由中心差分求得。")

    r.h1("六、实验结果")
    r.fig("lab4-mesh.png", "图 4-1　网格属性与平滑/平面着色：左 3381 顶点平滑，右 513 顶点平面")
    r.fig("lab4-bezier.png", "图 4-2　三次 Bezier 曲线与 de Casteljau 递推（t = 0.45，160 段采样）")
    r.fig("lab4-surface.png", "图 4-3　4×4 张量积 Bezier 曲面（28×28 采样，u/v 等参线）")
    r.fig("lab4-subdiv.png", "图 4-4　Chaikin 切角细分 0–4 级：7 → 14 → 28 → 56 → 112 个顶点")
    r.fig("lab4-pointcloud.png", "图 4-5　点云密度对比：3000 点（左）与 30000 点（右）")
    r.fig("lab4-sdf.png", "图 4-6　SDF/CSG：平滑并集后减去小球，96 步 ray marching")

    r.table(
        ["指标", "高模（平滑）", "低模（平面）", "注入缺陷后"],
        [
            ["顶点 / 三角形 / 索引", "3381 / 6400 / 19200", "513 / 896 / 2688", "3381 / 6400 / 19200"],
            ["位置重复顶点", "181", "65", "181"],
            ["按位置焊接后顶点", "3200", "448", "3200"],
            ["退化三角形", "0", "0", "0"],
            ["边界边（仅 1 个面）", "360", "128", "360"],
            ["非流形边（≥3 个面）", "0", "0", "0"],
            ["绕序不一致边", "0", "0", "6"],
            ["法线长度异常", "0", "0", "0"],
            ["包围盒尺寸", "3.144 × 3.284 × 1.549", "3.129 × 3.271 × 1.535", "3.144 × 3.284 × 1.549"],
        ],
        widths=[4.4, 4.6, 4.4, 4.2],
        cap="表 1　网格诊断结果（同一份几何数据的离线统计）",
        font_size=8.2,
        center_cols=[1, 2, 3],
    )

    r.table(
        ["级别", "顶点数", "相对 L0", "形态观察"],
        [
            ["L0", "7", "1×", "原始七边形，7 个尖角"],
            ["L1", "14", "2×", "角被削平，折线仍明显"],
            ["L2", "28", "4×", "轮廓接近凸包"],
            ["L3", "56", "8×", "只有放大时看出折线"],
            ["L4", "112", "16×", "轮廓平滑，逼近二次 B 样条极限"],
        ],
        widths=[2.4, 3.2, 3.2, 7.4],
        cap="表 2　Chaikin 细分 0–4 级的规模与形态",
        center_cols=[0, 1, 2],
    )

    r.body("Bezier 参数记录：P0(−4, −1)、P1(−1.6, 2.6)、P2(1.6, −2.6)、P3(4, 1)；t = 0.45 时 Q0(−2.9200, 0.6200)、"
           "Q1(−0.1600, 0.2600)、Q2(2.6800, −0.9800)，R0(−1.6780, 0.4580)、R1(1.1180, −0.2980)，"
           "B(0.45) = (−0.4198, 0.1178)。de Casteljau 结果与 Bernstein 直接求值逐分量一致（误差 < 10⁻⁹）。")

    r.table(
        ["表示", "表达能力", "精度 / 可控性", "存储", "编辑", "渲染成本"],
        [
            ["三角网格", "任意拓扑与细节", "由采样密度决定", "O(V+F)，索引共享", "顶点级直观，拓扑难改", "光栅化最快"],
            ["参数曲线/曲面", "光滑解析面，难表达任意拓扑", "控制点少、精度高", "极小（控制点）", "控制点编辑；B 样条局部支撑", "需细分后三角化"],
            ["细分曲面", "光滑且任意拓扑", "由层级决定", "每级 2×/4×", "编辑低模控制网格", "随层级指数增长"],
            ["点云", "直接表达扫描数据", "由采样密度决定", "O(N)，较大", "难以直接编辑", "点精灵，无真实遮挡"],
            ["隐式/SDF", "布尔组合与平滑融合强", "受步长与迭代限制", "小（函数/体素）", "改参数容易，局部拉伸难", "每像素多步，开销大"],
            ["CSG/B-rep", "精确实体布尔", "尺寸精确", "大（拓扑+解析面）", "特征级编辑强", "需三角化后渲染"],
        ],
        widths=[3.0, 4.2, 4.0, 3.6, 4.4, 4.0],
        cap="表 3　六类三维表示方法对比",
        font_size=7.9,
    )

    r.table(
        ["场景", "首选表示", "理由", "辅助手段"],
        [
            ["数字文物", "高密度三角网格 + 纹理", "扫描数据可直接三角化，渲染成熟", "保留点云存档；法线贴图补细节"],
            ["工业 CAD", "B-rep + NURBS", "尺寸精确、特征可编辑", "导出三角网格用于预览"],
            ["粒子扫描", "点云", "数据原生离散，无需假设拓扑", "Poisson/MLS 重建为网格"],
            ["医学体数据", "体数据/标量场", "保留内部结构，可调阈值", "Marching Cubes 提取等值面"],
        ],
        widths=[3.4, 5.0, 7.2, 6.4],
        cap="表 4　四个典型场景的表示选型",
        font_size=8.2,
    )

    r.h1("七、结果分析")
    r.body("网格诊断中 360 条（低模 128 条）边界边并不是几何开口。Torus Knot 在 UV 接缝处拆分了顶点，"
           "存在 181 个（低模 65 个）位置相同但索引不同的重复顶点；按位置焊接后顶点数降为 3200（448），"
           "边界边与非流形边同时归零，说明接缝只是参数化接缝，几何上是封闭的。翻转 10 个三角形后只检测到 6 条"
           "绕序不一致边，是因为翻转区域内部共享边两次反向相互抵消，只有交界边被检出。")
    r.body("Chaikin 每级顶点数翻倍，L4 相对 L0 是 16 倍顶点、16 倍几何显存；极限曲线为 C¹ 的二次 B 样条，"
           "但细分不能凭空增加细节。工程上应在屏幕空间边长小于约 1 像素时停止细分，或用 GPU 曲面细分按视距控制层级。")
    r.body("六类表示各有取舍：网格适合渲染与扫描数据，参数曲面适合光滑工业外形，细分兼顾光滑与任意拓扑，"
           "点云是扫描数据的原生形式，SDF/CSG 擅长布尔组合与融合，B-rep 适合精确 CAD。选型应由数据来源、"
           "编辑需求与渲染预算共同决定。")

    r.h1("八、实验小结")
    r.body("本实验用同一套相机与交互框架并排展示六类表示，完成了网格属性检查、缺陷诊断、Bezier 曲线/曲面、"
           "Chaikin 细分、点云与 SDF/CSG 的可视化，并给出了表示方法对比表和四个场景的选型结论。"
           "诊断数据说明判断网格缺陷必须同时看几何与参数化，曲线/曲面参数记录与公式推导一致。")

    r.h1("九、思考题")
    r.h3("（1）为什么 B 样条比单段高次 Bezier 更适合复杂造型？")
    r.body("单段高次 Bezier 的任一控制点基函数在整个 [0, 1] 上都非零，移动一个点会改变整条曲线；控制点一多，"
           "次数随之升高，求值与求导成本增大，数值稳定性下降，拼接多段还要额外满足连续性约束。"
           "B 样条把曲线写成次数固定的分段多项式，基函数只在 p + 1 个节点区间内非零，移动控制点只影响局部；"
           "次数不随控制点数量增长，数值稳定；段间连续性由节点重数直接控制，因此适合用大量控制点拼出复杂造型。")
    r.h3("（2）点云怎样转换为可渲染表面？")
    r.body("常见路线有三条：① 表面重建，先估计法线，再用 Poisson 重建、Marching Cubes、Delaunay/Alpha Shapes 或 "
           "Ball Pivoting 生成三角网格；② 点绘制，用点精灵或 splatting 按屏幕足迹绘制圆盘并做深度混合，适合实时预览；"
           "③ 隐式拟合，用 RBF、MLS 或神经网络拟合 SDF，再 ray marching 或提取网格。重建后还需去噪、下采样、"
           "孔洞修补、网格简化与 UV 展开，才能进入常规渲染管线。")

    return r.save()


# =====================================================================
# 实验五
# =====================================================================

def lab5():
    r = Report(
        "计算机图形学实验五_实验报告.docx",
        "实验五  光照、材质与 PBR 场景",
        [
            "掌握 Lambert、Phong/Blinn-Phong 局部光照模型的向量和参数。",
            "理解 BRDF、微表面模型、金属度/粗糙度工作流和环境光照。",
            "能够建立正确的 sRGB/线性/HDR 颜色工作流并比较色调映射。",
            "能够根据法线、光源、材质和曝光诊断常见画面失真。",
        ],
        "在同一测试场景中对照 Lambert、Blinn-Phong 与 PBR 三种材质，显示 N/L/V/H 向量；用 5×5 金属度/粗糙度矩阵"
        "观察高光宽度与环境反射清晰度的变化；在自发光强度 6.0 的 HDR 场景中比较 Linear、Reinhard、ACES Filmic "
        "三种色调映射；用同一张颜色纹理比较 SRGBColorSpace 与 NoColorSpace 的差异，并记录五类错误配置的症状、"
        "根因与修复。场景使用两盏方向光、一盏点光、环境光与 PMREM 环境贴图。详见附页。",
    )

    r.h1("一、实验目的")
    for i, g in enumerate([
        "掌握 Lambert、Phong/Blinn-Phong 局部光照模型的向量和参数。",
        "理解 BRDF、微表面模型、金属度/粗糙度工作流和环境光照。",
        "能够建立正确的 sRGB/线性/HDR 颜色工作流并比较色调映射。",
        "能够根据法线、光源、材质和曝光诊断常见画面失真。",
    ]):
        r.body(f"{i + 1}. {g}", indent=False)

    r.h1("二、实验类型与学时")
    r.body("本实验属于验证性与综合性实验，实验学时为 2 学时（90 分钟）。")

    r.h1("三、实验原理")
    r.body("Lambert 漫反射只描述入射能量随夹角余弦的衰减：")
    r.formula("L_d = k_d · I_i · max(0, n · l)")
    r.body("Blinn-Phong 用半程向量近似镜面反射：")
    r.formula("L_s = k_s · I_i · max(0, n · h)ˢ，  h = (l + v) / |l + v|")
    r.body("PBR 使用 Cook-Torrance 微表面 BRDF：")
    r.formula("f_r = k_d/π + D(h)F(v,h)G(l,v,h) / (4(n·l)(n·v))")
    r.body("其中 D 为 GGX 法线分布，F 为 Schlick 菲涅耳，G 为 Smith 几何遮蔽；α = roughness²：")
    r.formula("D(h) = α² / (π((n·h)²(α² − 1) + 1)²)")
    r.formula("F(v,h) = F₀ + (1 − F₀)(1 − v·h)⁵")
    r.formula("k_d = (1 − F)(1 − metalness)")
    r.body("环境光照使用 split-sum 近似：预过滤环境贴图按粗糙度选择模糊层级，再乘 BRDF 积分查找表。"
           "颜色纹理需要先做 sRGB→Linear 解码，HDR 结果经曝光与色调映射后再编码到显示空间。")

    r.h1("四、实验环境")
    env_table(r)

    r.h1("五、实验过程")
    r.h2("5.1 标准材质测试场景")
    r.body("场景使用金色基色（#D8B25A）、同一组球体几何与相机；光照为两盏方向光（主光 + 青色轮廓光）、"
           "一盏青色点光（位置 (−5, 4.2, 5)，强度 35）与环境光；场景环境贴图由 RoomEnvironment 经 PMREM 预过滤生成，"
           "PBR 与地面会采样，Lambert/Phong 不使用。")
    r.h2("5.2 三种材质对照")
    r.body("左球使用 MeshLambertMaterial；中球使用 MeshPhongMaterial（specular 白色，shininess 90）；"
           "右球使用 MeshPhysicalMaterial（metalness 0.9，roughness 0.28，envMapIntensity 1.1）。"
           "中间球叠加 N（青）、L（黄）、V（绿）、H（粉）四个 ArrowHelper，V 指向相机，因此投影中近似为一个点。")
    r.h2("5.3 5×5 金属度/粗糙度矩阵")
    r.body("横向 metalness 从 0 到 1（步长 0.25），纵向 roughness 从 0.05 到 1，基色统一为金色，"
           "使用 HDR 环境贴图，envMapIntensity 1.2。")
    r.h2("5.4 色调映射对照")
    r.body("三个球的自发光强度为 6.0，曝光 1.0；把画布分成三列，分别设置 renderer.toneMapping 为 Linear、"
           "Reinhard、ACES Filmic，并按列校正相机宽高比后重新渲染。")
    r.h2("5.5 颜色空间诊断")
    r.body("同一张 256×256 彩虹纹理分别标记 SRGBColorSpace 与 NoColorSpace，贴到两个相同材质的球体上，"
           "比较亮度与饱和度；同时记录中灰 0.5 在正确/错误解码下的数值。")
    r.h2("5.6 错误配置诊断")
    r.body("结合临时修改材质与纹理配置，记录法线反向、光强单位不合理、环境贴图缺失、颜色空间错误、"
           "法线贴图按 sRGB 解码五类问题的症状、根因与修复方式；颜色空间错误保留截图作为证据。")

    r.h1("六、实验结果")
    r.fig("lab5-materials.png", "图 5-1　Lambert / Blinn-Phong / PBR 材质对照与 N/L/V/H 向量")
    r.fig("lab5-matrix.png", "图 5-2　5×5 金属度/粗糙度矩阵（横向 metalness 0→1，纵向 roughness 0.05→1）")
    r.fig("lab5-tonemap.png", "图 5-3　Linear / Reinhard / ACES Filmic 色调映射对照（自发光强度 6.0）")
    r.fig("lab5-color.png", "图 5-4　颜色空间诊断：左 SRGBColorSpace，右 NoColorSpace")

    r.body("矩阵观察规律：从左到右金属度升高，漫反射底色消失、整体变暗，镜面反射被基色染成金色；"
           "从上到下粗糙度升高，高光由锐利小亮斑变为宽而暗的亮区，环境反射由清晰变模糊；右上角（metalness 1，"
           "roughness 0.05）反射最强、对比最大，左下角最平、最接近纯漫反射。")
    r.body("颜色空间：中灰 0.5 正确解码后为 0.214，参与光照后再编码回 0.5；若漏掉解码，0.5 被当作线性值，"
           "输出编码后约为 0.735，因此右球整体偏亮、饱和度与对比下降。")

    r.table(
        ["参数", "出现位置", "物理/视觉意义", "本实验取值"],
        [
            ["k_d / baseColor", "Lambert、PBR", "漫反射反照率（线性空间），决定固有色", "金色；金属度升高后按 (1−F)(1−metalness) 衰减"],
            ["k_s / F₀", "Blinn-Phong、PBR", "镜面反射率；非金属约 0.04，金属取基色", "Phong 用白色 ks；PBR 金属高光呈金色"],
            ["shininess", "Blinn-Phong", "高光聚拢程度，越大越窄越亮（非物理）", "90，高光小而锐利"],
            ["roughness", "PBR", "微表面斜率分布宽度，α = roughness²", "0.05→1，高光由锐利变宽暗"],
            ["metalness", "PBR", "0 电介质（漫反射 + 4% 镜面），1 导体（无漫反射、镜面染色）", "0→1，底色变暗、高光染色"],
            ["envMapIntensity", "PBR", "环境贴图对反射与间接光的缩放", "1.1 / 矩阵 1.2"],
            ["exposure", "渲染器", "对 HDR 线性值整体缩放", "1.0，三列一致"],
        ],
        widths=[3.0, 3.6, 7.4, 6.0],
        cap="表 1　光照与材质参数的物理/视觉意义",
        font_size=8.0,
    )

    r.table(
        ["模式", "映射关系", "高光处理", "截图现象"],
        [
            ["Linear", "C′ = clamp(C, 0, 1)", "超过 1 直接截断", "球心大片纯白，橙色层次丢失"],
            ["Reinhard", "C′ = C / (1 + C)", "整体压缩，永不溢出", "整体偏灰黄，白点缩小，对比下降"],
            ["ACES Filmic", "分段拟合的 S 曲线", "肩部平滑滚降，保留层次", "过渡自然，仍能分辨橙色到白色"],
        ],
        widths=[3.0, 5.0, 4.6, 7.0],
        cap="表 2　三种色调映射对比",
        font_size=8.4,
    )

    r.table(
        ["错误配置", "症状", "根因", "修复"],
        [
            ["法线反向/负缩放", "受光面变黑、背面发亮，明暗颠倒", "n·l 符号错误；负缩放翻转法线", "统一绕序；负缩放对象翻转法线"],
            ["光强单位不合理", "过曝、高光面积异常大", "光强过高，未按物理单位与距离衰减", "降低 intensity，点光用 1/d²，配 exposure"],
            ["环境贴图缺失", "metalness=1 的球近黑", "金属没有漫反射，缺少环境反射", "配置 RoomEnvironment/PMREM"],
            ["颜色空间错误", "整体偏亮发灰，对比下降（图 5-4）", "颜色纹理未做 sRGB→Linear 解码", "标记 SRGBColorSpace"],
            ["法线贴图按 sRGB 解码", "凹凸方向偏移、浮雕失真", "法线是向量数据，非线性编码改变方向", "标记 NoColorSpace"],
        ],
        widths=[3.6, 5.2, 5.2, 5.0],
        cap="表 3　五类错误配置的症状、根因与修复",
        font_size=8.2,
    )

    r.h1("七、结果分析")
    r.body("三种材质对照说明：Lambert 只有余弦衰减，没有高光；Blinn-Phong 用半程向量近似高光，参数直观但非物理；"
           "Cook-Torrance 把高光拆成分布、菲涅耳、遮蔽三项，用金属度/粗糙度两个直观参数控制，能表现环境反射与"
           "能量守恒。5×5 矩阵验证了金属度与粗糙度的独立性：金属度决定“反射什么颜色、有没有漫反射”，"
           "粗糙度决定“反射多清晰、高光多宽”。")
    r.body("色调映射对照说明 HDR 结果必须经过合适的压缩曲线：Linear 只适合 LDR，Reinhard 计算便宜但整体偏灰，"
           "ACES Filmic 的 S 形曲线在高光端压缩、中间调保持对比，是实时渲染中较通用的选择。"
           "颜色空间诊断说明“纹理是什么数据，就用什么色彩空间解码”是颜色正确的前提。")

    r.h1("八、实验小结")
    r.body("本实验完成了三种光照模型对照、5×5 材质矩阵、三种色调映射、颜色空间诊断与五类错误配置记录，"
           "给出了公式、参数意义和截图证据。实验表明：材质参数不是“调到好看”，而是对应明确的物理量；"
           "颜色空间与色调映射是 HDR 渲染链路中不可分割的两步。")

    r.h1("九、思考题")
    r.h3("（1）粗糙度为什么同时改变高光宽度和环境反射清晰度？")
    r.body("两者来自同一个物理量。粗糙度是微表面法线分布的宽度（GGX 中 α = roughness²）：分布越宽，镜面反射方向"
           "从一个方向扩展成一个锥形，高光斑变大、峰值降低；同样，环境反射应该采样一个大范围的平均，预过滤环境贴图"
           "按粗糙度选择更模糊的 Mip 层级，反射画面自然变模糊。二者是同一分布在直接光与环境光下的两种表现。")
    r.h3("（2）金属表面为什么通常没有漫反射项？")
    r.body("漫反射来自光进入介质内部、多次散射后从表面附近射出的能量。金属中存在大量自由电子，入射光在极薄表层内"
           "就被反射或吸收，几乎不能进入内部再散射，因此没有漫反射，只有镜面反射。反射光被金属的 F₀（基色）染色，"
           "所以金属高光呈金色、电介质高光基本为白色。能量守恒的 PBR 中写成 k_d = (1−F)(1−metalness)，"
           "metalness = 1 时漫反射项为 0。")

    return r.save()


# =====================================================================
# 实验六
# =====================================================================

def lab6():
    r = Report(
        "计算机图形学实验六_实验报告.docx",
        "实验六  纹理采样与程序化着色器",
        [
            "掌握 UV、寻址、过滤、MipMap 和各向异性过滤的使用与画质影响。",
            "掌握法线贴图的 TBN 切线空间解释和环境贴图的基本采样。",
            "能够使用 GLSL、ShaderMaterial、uniform、噪声和 SDF 实现程序化效果。",
            "能够从画质、显存、带宽和帧时间评价纹理与着色器方案。",
        ],
        "用 256×256 棋盘纹理比较 Repeat/Clamp/MirroredRepeat 与 Nearest/Linear；用远景地面比较关闭 MipMap 与 "
        "MipMap + 16× 各向异性的摩尔纹差异；用程序化高度场生成法线贴图并可视化 T/B/N；用全屏 ShaderMaterial "
        "实现 6 层 fBm 火焰与圆/方框/线段 SDF；在 1280×720 下测量 octave 数、分辨率与纹理尺寸对帧时间的影响，"
        "并记录三类真实着色器错误日志。详见附页。",
    )

    r.h1("一、实验目的")
    for i, g in enumerate([
        "掌握 UV、寻址、过滤、MipMap 和各向异性过滤的使用与画质影响。",
        "掌握法线贴图的 TBN 切线空间解释和环境贴图的基本采样。",
        "能够使用 GLSL、ShaderMaterial、uniform、噪声和 SDF 实现程序化效果。",
        "能够从画质、显存、带宽和帧时间评价纹理与着色器方案。",
    ]):
        r.body(f"{i + 1}. {g}", indent=False)

    r.h1("二、实验类型与学时")
    r.body("本实验属于综合性与设计性实验，实验学时为 2 学时（90 分钟）。")

    r.h1("三、实验原理")
    r.body("双线性过滤由采样点周围四个 texel 按小数坐标加权；三线性过滤进一步在相邻 Mip 层之间插值。"
           "Mip 层由屏幕像素在纹理空间的导数估算，用于降低缩小纹理时的高频走样。")
    r.body("切线空间法线 n_t 经 TBN 矩阵变换到着色空间：")
    r.formula("n = normalize(TBN · (2 · texture(normalMap, uv).xyz − 1))")
    r.body("SDF 用到边界的带符号距离描述形状，用 min/max 实现并、交、差，用 smoothstep/fwidth 抗锯齿：")
    r.formula("fill = 1 − smoothstep(0, fwidth(d)·1.5, d)")

    r.h1("四、实验环境")
    env_table(r, [["图形能力", "MAX_TEXTURE_SIZE = 16384，MAX_TEXTURE_MAX_ANISOTROPY = 16"]])

    r.h1("五、实验过程")
    r.h2("5.1 纹理寻址与放大过滤")
    r.body("四个 3.4×3.4 的平面使用同一张 256×256 棋盘纹理，UV 缩放 2.5 倍；分别设置 Repeat+Linear、"
           "ClampToEdge+Linear、MirroredRepeat+Linear、Repeat+Nearest。")
    r.h2("5.2 MipMap 与各向异性过滤")
    r.body("两块 11×26 的平面铺在地面上，重复 4×18，向远处延伸。左块关闭 MipMap（generateMipmaps = false，"
           "minFilter = Linear，anisotropy 1）；右块生成完整 Mip 链并开启 16× 各向异性与 LinearMipmapLinear。")
    r.h2("5.3 法线贴图与 TBN")
    r.body("高度场由三项正弦/余弦叠加生成，用中心差分求梯度，编码为 RGB = n·0.5 + 0.5，repeat 5×5，"
           "normalScale 1.0，colorSpace = NoColorSpace；左球启用 normalMap，右球只使用几何法线，"
           "并在球面一点绘制 T（红）/B（绿）/N（青）三个轴。")
    r.h2("5.4 程序化着色器")
    r.body("全屏 ShaderMaterial：左侧用 value noise 叠加 6 层 fBm，并对坐标再做一次 fBm 域扭曲，uTime 驱动火焰流动；"
           "右侧用 sdCircle、sdBox、sdSegment 的 min 组合图案，用 fwidth 估计像素覆盖宽度并 smoothstep 抗锯齿。")
    r.h2("5.5 性能测量与错误诊断")
    r.body("在 Chrome（ANGLE / Intel UHD）上以 1280×720 全屏绘制，每个采样点连续绘制 8 次（纹理项 16 次）后"
           "调用 readPixels 强制同步，取 30 个样本的平均值与 P95。错误诊断分别注入 vec2 = float、未声明 uTime、"
           "常量除以零，并记录 gl.getShaderInfoLog 的真实输出。")

    r.h1("六、实验结果")
    r.fig("lab6-filter.png", "图 6-1　寻址与放大过滤：Repeat / Clamp / MirroredRepeat / Nearest")
    r.fig("lab6-mipmap.png", "图 6-2　MipMap 与各向异性：左无 MipMap（摩尔纹），右 MipMap + 16×")
    r.fig("lab6-normal.png", "图 6-3　法线贴图与 TBN：左启用 normalMap，右为几何法线")
    r.fig("lab6-procedural.png", "图 6-4　程序化着色器：6 层 fBm 火焰与 SDF 图案")

    r.body("纹理尺寸从 256² 增大到 2048²，显存增加 64 倍，但单趟采样时间只从 0.091 ms 变为 0.096 ms，"
           "说明本场景中纹理采样不是瓶颈；Mip 链让远处采样落在低层，纹理缓存吸收了大部分访问。"
           "真正的像素成本来自 fBm 这类逐像素计算。")

    r.table(
        ["尺寸", "单层 RGBA8", "含 Mip 链", "相对 256²"],
        [
            ["256 × 256", "0.25 MiB", "0.33 MiB", "1×"],
            ["512 × 512", "1.00 MiB", "1.33 MiB", "4×"],
            ["1024 × 1024", "4.00 MiB", "5.33 MiB", "16×"],
            ["2048 × 2048", "16.00 MiB", "21.33 MiB", "64×"],
        ],
        widths=[4.2, 4.6, 4.6, 3.6],
        cap="表 1　RGBA8 纹理显存估算",
        center_cols=[1, 2, 3],
    )

    r.table(
        ["Octave 数", "平均 (ms)", "P95 (ms)", "相对 2 层"],
        [
            ["2", "0.725", "0.813", "100%"],
            ["4", "1.155", "1.188", "159%"],
            ["6", "1.696", "1.725", "234%"],
            ["8", "2.218", "2.250", "306%"],
        ],
        widths=[3.4, 4.0, 4.0, 4.0],
        cap="表 2　fBm octave 数对帧时间的影响（1280×720）",
        center_cols=[0, 1, 2, 3],
    )

    r.table(
        ["变量", "设置", "平均 (ms)", "结论"],
        [
            ["分辨率", "1600 × 900（6 层）", "1.695", "像素数 4× 时耗时约 3.75×，fill-rate 受限"],
            ["分辨率", "800 × 450（6 层）", "0.452", "降分辨率最直接有效"],
            ["纹理尺寸", "256²", "0.091", "采样耗时几乎不变"],
            ["纹理尺寸", "2048²", "0.096", "显存 64×，耗时略升"],
        ],
        widths=[3.2, 5.6, 3.6, 8.0],
        cap="表 3　分辨率与纹理尺寸对帧时间的影响",
        font_size=8.4,
        center_cols=[2],
    )

    r.table(
        ["注入错误", "实际日志", "结果", "修复"],
        [
            ["vec2 = float", "ERROR: 0:4: '=' : dimension mismatch；cannot convert from 'highp float' to 'highp 2-component vector of float'", "编译失败", "补成 vec2(a) 或改正分量"],
            ["未声明 uTime", "ERROR: 0:4: 'uTime' : undeclared identifier", "编译失败", "声明 uniform float uTime 并绑定"],
            ["常量除以零", "WARNING: 0:4: '/' : Divide by zero during constant folding", "编译通过，结果 inf", "用 max(denom, 1e-5) 保护"],
        ],
        widths=[3.2, 8.6, 4.0, 4.6],
        cap="表 4　着色器错误诊断（实际编译日志）",
        font_size=7.9,
    )

    r.code("""float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i), b = hash(i + vec2(1, 0));
  float c = hash(i + vec2(0, 1)), d = hash(i + vec2(1, 1));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++) {
    v += a * noise(p);
    p = p * 2.03 + 11.7;
    a *= 0.5;
  }
  return v;
}""")

    r.h1("七、结果分析")
    r.body("寻址与过滤的差异只在 UV 超出 [0,1] 或放大时出现：Repeat 连续平铺，Clamp 产生边缘拉伸，"
           "MirroredRepeat 镜像翻转，Nearest 放大后呈块状。MipMap 用约 33% 的额外显存换取远处不闪烁；"
           "16× 各向异性主要改善掠射角下的清晰度。")
    r.body("octave 数与耗时近似线性，每增加 2 层约增加 0.5 ms；8 层是 2 层的 3.06 倍，属于纯 ALU 开销。"
           "分辨率从 800×450 提高到 1600×900，像素数 4 倍，耗时约 3.75 倍，说明片元着色器是 fill-rate 受限。"
           "纹理尺寸主要消耗显存与带宽，而不是每像素的采样时间。")

    r.h1("八、实验小结")
    r.body("本实验把纹理采样拆成寻址、过滤、MipMap、各向异性四个可独立切换的维度，固定了每种配置的典型症状；"
           "法线贴图部分说明了 TBN 基与线性数据的重要性；程序化部分用 fBm 与 SDF 展示了不依赖纹理的着色方式。"
           "性能测量给出的结论是：像素着色器的 ALU 成本与分辨率是主要开销，纹理尺寸主要消耗显存而非采样时间。")

    r.h1("九、思考题")
    r.h3("（1）为什么法线贴图通常不能按 sRGB 解码？")
    r.body("sRGB 是为“人眼感知的颜色”设计的非线性编码，目的是在 8 位精度下更均匀地分配亮度。而法线贴图存的是"
           "向量分量：x、y、z 被线性映射到 [0, 1]，没有感知含义。按 sRGB 解码会让每个分量经过一条曲线，"
           "原本的 0.5（对应 0）变成约 0.214，向量方向与长度都被改变，平坦区域不再对应 (0,0,1)，凹凸方向整体偏移。"
           "因此法线、粗糙度、金属度、AO 等数据纹理必须使用线性空间（NoColorSpace），只有颜色纹理才标记 sRGB。")
    r.h3("（2）各向异性过滤主要改善哪类观察角度？")
    r.body("改善掠射角（视线与表面接近平行）下的清晰度。以地面为例，远处像素在纹理空间中的覆盖区域是沿视线方向"
           "拉长的椭圆；各向同性过滤只能用正方形近似，按较长边选择 Mip 层级，垂直方向被过度模糊。"
           "各向异性过滤沿长轴取多个样本（2×、4×、8×、16×），在保持远处不闪烁的同时保留沿视线方向的细节，"
           "主要改善地板、道路、跑道等大面积斜视表面的远处画质。")

    return r.save()


def build():
    paths = [lab1(), lab2(), lab3(), lab4(), lab5(), lab6()]
    for p in paths:
        print("saved", p)
    return paths


if __name__ == "__main__":
    build()
