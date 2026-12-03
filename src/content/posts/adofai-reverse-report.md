---
title: 'A Dance of Fire and Ice 逆向分析报告'
date: 2026-12-03
category: knowledge
tags: ['unity', 'dnspy', 'harmony', 'modding', '逆向']
summary: '对 A Dance of Fire and Ice 的判定逻辑做静态定位与运行时验证：从 HitMargin 锚点找到 RDC.auto，用 UMM + Harmony 打成可开关的插件'
---

## 0.写在前面
室友突然传了一个冰与火之歌的学习版，然后整个寝室沉浸在冰与火之歌之中，比谁的进度快

然后我把mcp接到了dsh上逆向，写了下文的逆向分析报告

> 分析日期：2026-12-01 ｜ 报告生成：2026-12-03
> 分析人员：个人研究（本地授权环境）
> 工具链：dnSpy.Console 6.6.0、Harmony 2.0.2、UnityModManager 0.22.15、csc 4.0.30319、rstrtmgr；IDA Pro 9.2（初期目标误判阶段）

## 1. 目标概述

| 属性 | 值 |
|---|---|
| 主程序 | `A Dance of Fire and Ice.exe` |
| 文件类型 | PE32+ (x64)，Unity 启动器 |
| 大小 | 650,752 B |
| SHA256 | `567aaf8c4228523d9b2a72376bdad02db0011bc5940c6723811aad28188c3611` |
| 引擎 / 运行时 | Unity 2019.3.0f6 + Mono（非 IL2CPP） |
| 构建版本 | r76（2021-09-03） |
| 核心程序集 | `_Data/Managed/Assembly-CSharp.dll`，760,320 B |
| 程序集 SHA256 | `75e1aa4cb5f056f1b1f925501218aaa249a54904f104dc9aecb402cc003b01c2` |
| 加载器 | UnityDoorstop 2.7.1（`winhttp.dll` 代理） |
| 运行环境 | Windows 11 26200，.NET Framework 4.0.30319 |

## 2. 任务范围

| 项 | 内容 |
|---|---|
| 目标 | 本地单机游戏判定逻辑分析，输出可开关的判定/自动演奏控制插件 |
| 边界 | 不修改游戏本体文件；不涉及反调试、DRM、联机公平性；不做分发 |
| 结论等级 | 静态定位 + 运行时验证（见 §5、§9） |

## 3. 静态分析

### 3.1 加载链（导入依赖的等价锚点）

游戏主程序无业务逻辑，仅负责拉起 Unity 运行时；Mod 能力全部来自外部注入链：

```
A Dance of Fire and Ice.exe
  └─ winhttp.dll                      (UnityDoorstop 2.7.1, DLL 代理劫持)
       └─ doorstop_config.ini          targetAssembly 指向加载目标
            └─ UnityModManager.dll     (0.22.15, 扫描 Mods/ 并反射调用 Load)
                 └─ 0Harmony.dll       (2.0.2, 运行时方法补丁)
```

`Assembly-CSharp.dll` 的编译期依赖含 `RDTools.dll`（`scrController : RDBaseDll`）、`UnityEngine.*` 模块与 `0Harmony`，此依赖集构成插件的编译基线。

### 3.2 判定逻辑定位

以字符串/枚举 `HitMargin` 为锚点检索反编译产物（492 个 `.cs`），命中 111 处，归并至 4 个关键类型：

| 类型 | 职责 |
|---|---|
| `scrController` | 状态机、命中派发、失败判定、关卡加载 |
| `scrPlanet` | 角度推进、命中目标选择、自动命中判定 |
| `scrMisc` | 判定窗口计算与判定等级映射 |
| `scrMistakesManager` | 命中统计 |

判定窗口与等级映射均为纯静态函数，签名如下：

```csharp
// scrMisc.cs:220
public static double GetAdjustedAngleBoundaryInDeg(
    HitMarginGeneral marginType, double bpmTimesSpeed, double conductorPitch)

// scrMisc.cs:283
public static HitMargin GetHitMargin(
    float hitangle, float refangle, bool isCW, float bpmTimesSpeed, float conductorPitch)
```

`GetAdjustedAngleBoundaryInDeg` 内部把难度时间窗（Lenient 0.091s / Normal 0.065s / Strict 0.04s）按 `currentSpeedRun` 归一，再经 `TimeToAngleInRad` 转成角度，并以 `HITMARGIN_COUNTED`、45°、30° 为下限，分 Counted / Perfect / Pure 三档返回。

### 3.3 自动演奏能力

游戏内置完整自动演奏实现，由静态属性 `RDC.auto`（实际存储于 `RDConstants.data.auto`）控制：

```csharp
// scrController.cs:90  PlayerControl_Update
if ((RDC.auto || this.benchmarkMode) && scrController.isGameWorld)
{
    int num = (RDC.useOldAuto ? 1 : 5);
    while (num > 0 && this.chosenplanet.AutoShouldHitNow())
    { this.keyBufferCount = 0; this.Hit(); num--; }
}
```

```csharp
// scrPlanet.cs:637  SwitchChosen —— 自动模式下强制最高判定
if (this.controller.midspinInfiniteMargin || (RDC.auto && !RDC.useOldAuto))
    hitMargin = HitMargin.Perfect;
```

```csharp
// scrController.cs:147  FailAction —— 自动模式下短路失败流程
if (RDC.auto && !RDC.useOldAuto) return;
```

即 `RDC.auto = true` 同时满足「自动命中 + 全 Perfect + 不失败」三项需求。

该开关的常规入口被刻意限制：

- `scrController.cs:552`（`Awake`）无条件执行 `RDC.auto = false;`，每次进关重置；
- `RDC.debug` 的 setter 校验 Discord 用户名白名单，仅白名单用户可用 `Shift+A` 切换；
- 其余入口仅录音/渲染模式（`GCS.d_recording`）与编辑器 Auto 按钮。

## 4. 证据

| ID | source_type | source_ref | content_hash | repro_command | 摘要 |
|---|---|---|---|---|---|
| E-001 | file | `Assembly-CSharp.dll` | `75e1aa4c…b01c2` | `dnSpy.Console.exe -o src --asm-path <Managed> Assembly-CSharp.dll` | 反编译产出 492 个 `.cs`，符号完整未混淆 |
| E-002 | file | `scrController.cs:552` | n/a | `Select-String -Path scrController.cs -Pattern "RDC.auto = false;"` | 确认 `Awake` 内重置逻辑 |
| E-003 | file | `scrMisc.cs:220,283` | n/a | `Select-String -Path scrMisc.cs -Pattern "GetAdjustedAngleBoundaryInDeg\|GetHitMargin"` | 判定窗口与等级映射签名 |
| E-004 | file | `scrPlanet.cs:637` / `scrController.cs:147` | n/a | `Select-String -Path *.cs -Pattern "RDC.auto && !RDC.useOldAuto"` | 自动模式强制 Perfect、失败短路 |
| E-005 | file | `doorstop_config.ini`（原始） | n/a | `Get-Content doorstop_config.ini` | `targetAssembly` 指向 `C:\Users\chenb\…`，本机不存在；UMM `Log.txt` 时间戳停留 2021 |
| E-006 | log | `%LOCALAPPDATA%Low\7th Beat Games\…\Player.log` | n/a | `Get-Content $log -TotalCount 2` | 非 ASCII 路径被 GBK→UTF-8 错解：`D:/妗岄潰/褰掓。/game锛?…`，进程退出码 1 |
| E-007 | log | `Managed/UnityModManager/Log.txt` | n/a | `Select-String -Path Log.txt -Pattern "SUCCESSFUL\|Injection"` | 修复后：`Injection successful` / `FINISH. SUCCESSFUL LOADED 2/2 MODS` |
| E-008 | log | 同上 | n/a | `Select-String -Path Log.txt -Pattern "AdofaiAutoCheat"` | `Harmony 补丁注入成功: GetAdjustedAngleBoundaryInDeg / GetHitMargin` |
| E-009 | command | rstrtmgr `RmGetList` | n/a | 见 §7.2 | 目录重命名阻塞者：`PID=16508 App='The Interactive Disassembler'` |

## 5. 发现

| ID | 结论 | severity | category | status | evidence_ids | location | confidence |
|---|---|---|---|---|---|---|---|
| F-001 | 自动演奏为内置能力，唯一阻碍是 `Awake` 每次重置 `RDC.auto` | n/a_re | design | validated | E-001,E-002,E-004 | `scrController.cs:552` | high |
| F-002 | 判定窗口集中于单一静态函数，可整体缩放实现难度调整 | n/a_re | reverse_algo | validated | E-001,E-003 | `scrMisc.cs:220` | high |
| F-003 | 判定等级可由 `GetHitMargin` 后置改写，实现强制 Perfect | n/a_re | reverse_algo | validated | E-003,E-004 | `scrMisc.cs:283` | high |
| F-004 | Doorstop 配置携带打包者机器绝对路径，导致 Mod 框架静默失效 | medium | misconfig | validated | E-005,E-007 | `doorstop_config.ini:3` | high |
| F-005 | 非 ASCII 安装路径导致 Mono 初始化失败并以退出码 1 终止 | medium | other | validated | E-006 | 安装路径 | high |

**F-001 影响**：任何外部逻辑只需在关卡运行期持续将 `RDC.auto` 置真，即可稳定获得自动命中，无需修改游戏文件。

## 6. 路径

### P-001 — 判定调用路径（callflow）

```
PlayerControl_Update 每帧
  → RDC.auto 为真
  → chosenplanet.AutoShouldHitNow()         (角度接近出口，容差 0.5°)
  → scrController.Hit()
  → scrPlanet.SwitchChosen()
      ├─ RDC.auto && !useOldAuto → hitMargin = Perfect        [F-001]
      └─ 否则 → scrMisc.GetHitMargin()                        [F-003]
                  → scrMisc.GetAdjustedAngleBoundaryInDeg()   [F-002]
  → scrMistakesManager.AddHit(hitMargin)
```

### P-002 — 实现路径（solve）

```
判定引擎类型 (Mono)
  → 反编译 Assembly-CSharp.dll              [E-001]
  → 锚点 HitMargin 定位判定链                [E-003]
  → 发现 RDC.auto 与 Awake 重置              [E-002]
  → 选择 UMM+Harmony 注入（不改本体）
      ├─ OnUpdate 持续置真 RDC.auto
      ├─ Postfix GetAdjustedAngleBoundaryInDeg × 倍率
      └─ Postfix GetHitMargin → Perfect
  → 修复加载链 doorstop_config.ini           [E-005→E-007]
  → 迁移至 ASCII 路径                        [E-006]
  → 日志验证三层证据                         [E-008]
```

## 7. 复现步骤

### 7.1 静态定位

```powershell
$dnspy = "<dnspy>\dnSpy.Console.exe"
$managed = "D:\ADOFAI\A Dance of Fire and Ice_Data\Managed"
& $dnspy -o src --asm-path $managed --no-resources --no-baml `
    "$managed\Assembly-CSharp.dll"

Select-String -Path src\Assembly-CSharp\scrController.cs -Pattern "RDC.auto"
Select-String -Path src\Assembly-CSharp\scrMisc.cs -Pattern "GetAdjustedAngleBoundaryInDeg|GetHitMargin"
```

### 7.2 文件占用排查（可选，用于确认目录迁移阻塞源）

```powershell
$sig = @"
using System; using System.Runtime.InteropServices;
public class RM2 {
  [StructLayout(LayoutKind.Sequential)] public struct RM_UNIQUE_PROCESS { public int dwProcessId; public System.Runtime.InteropServices.ComTypes.FILETIME ProcessStartTime; }
  [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Unicode)] public struct RM_PROCESS_INFO {
    public RM_UNIQUE_PROCESS Process;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=256)] public string strAppName;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst=64)] public string strServiceShortName;
    public int ApplicationType; public uint AppStatus; public uint TSSessionId; [MarshalAs(UnmanagedType.Bool)] public bool bRestartable; }
  [DllImport("rstrtmgr.dll", CharSet=CharSet.Unicode)] public static extern int RmStartSession(out uint p, int f, string key);
  [DllImport("rstrtmgr.dll")] public static extern int RmEndSession(uint p);
  [DllImport("rstrtmgr.dll", CharSet=CharSet.Unicode)] public static extern int RmRegisterResources(uint p, uint n, string[] files, uint na, IntPtr app, uint ns, string[] svc);
  [DllImport("rstrtmgr.dll")] public static extern int RmGetList(uint p, out uint n, ref uint na, [In, Out] RM_PROCESS_INFO[] info, ref uint reason);
}
"@
Add-Type -TypeDefinition $sig

# 查询目标路径的占用进程
$h = 0; $key = [guid]::NewGuid().ToString()
[void][RM2]::RmStartSession([ref]$h, 0, $key)
$probe = @("D:\ADOFAI\A Dance of Fire and Ice.exe")
[void][RM2]::RmRegisterResources($h, 1, $probe, 0, [IntPtr]::Zero, 0, $null)
$need = 0; $have = 0
[void][RM2]::RmGetList($h, [ref]$need, [ref]$have, $null, [ref]$have)
if ($need -gt 0)
{
    $arr = New-Object RM2+RM_PROCESS_INFO[] $need
    $have = $need
    [void][RM2]::RmGetList($h, [ref]$need, [ref]$have, $arr, [ref]$have)
    $arr | Where-Object { $_.Process.dwProcessId -gt 0 } |
        ForEach-Object { "PID=$($_.Process.dwProcessId) App='$($_.strAppName)'" }
}
[void][RM2]::RmEndSession($h)
```

### 7.3 插件编译

```powershell
$managed = "D:\ADOFAI\A Dance of Fire and Ice_Data\Managed"
$umm     = "$managed\UnityModManager"
& "C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe" `
  /nologo /target:library /optimize+ /out:AdofaiAutoCheat.dll `
  /r:"$managed\Assembly-CSharp.dll" /r:"$managed\RDTools.dll" `
  /r:"$umm\UnityModManager.dll" /r:"$umm\0Harmony.dll" `
  /r:"$managed\UnityEngine.CoreModule.dll" `
  /r:"$managed\UnityEngine.InputLegacyModule.dll" `
  /r:"$managed\UnityEngine.IMGUIModule.dll" `
  Main.cs
```

编译期曾报 `CS0012: 类型"RDTools.RDBaseDll"在未引用的程序集中定义`，由 `scrController : RDBaseDll` 导致，补入 `RDTools.dll` 后通过。

### 7.4 加载链修复

```ini
; D:\ADOFAI\doorstop_config.ini（修改后）
[UnityDoorstop]
enabled = true
targetAssembly = A Dance of Fire and Ice_Data\Managed\UnityModManager\UnityModManager.dll
```

判据：`UnityModManager/Log.txt` 出现 `Injection successful` 与 `SUCCESSFUL LOADED 2/2 MODS`。

## 8. 实现设计

| 功能 | 挂载点 | 手法 | 生效条件 |
|---|---|---|---|
| 自动演奏 | `RDC.auto` | `OnUpdate` 在 gameworld 内持续置真；`autoForced` 标记仅还原自身写入 | 每帧 |
| 强制 Perfect | `scrMisc.GetHitMargin` | Harmony Postfix 改写 `__result` | 补丁注入后 |
| 判定窗口倍率 | `scrMisc.GetAdjustedAngleBoundaryInDeg` | Harmony Postfix 乘倍率（默认 1.0） | 实时 |

```csharp
[HarmonyPatch(typeof(scrMisc), "GetHitMargin")]
internal static class PatchHitMargin
{
    private static void Postfix(ref HitMargin __result)
    {
        if (!Main.Enabled || Main.Config == null || !Main.Config.forcePerfect) return;
        __result = HitMargin.Perfect;
    }
}
```

实现上刻意排除编辑场景（`levelEditorMode`）与非游戏世界，且关闭功能时只回滚自身修改，避免破坏游戏原生录音/回放状态。

**交付物**：`Mods/AdofaiAutoCheat/AdofaiAutoCheat.dll`，8,192 B，SHA256 `4e53a48c8b340f2008dc273650fd9135b291c22196db29225ceb030b6a649217`。未修改任何游戏本体文件。

## 9. 验证

| 层次 | 证据 | 结论 |
|---|---|---|
| 文件级 | E-007 | Mod 目录被扫描、`Info.json` 被解析 |
| 补丁级 | E-008 | Harmony 两处 Postfix 注入成功，无异常栈 |
| 运行级 | E-008 | 插件状态 `Active`，加载耗时 0.02s |
| 环境级 | E-006→E-007 | ASCII 路径 + 相对加载链后进程稳定运行 |

日志中未出现 `Exception` / `NullReference`；游戏进程在修复后持续存活（>75s 观测）。

## 10. 残留风险

| 项 | 说明 |
|---|---|
| 版本绑定 | 补丁依赖 `scrMisc`/`scrController` 方法名与签名，游戏更新后需重新定位 |
| Harmony 版本 | 运行库为 2.0.2，仅支持基础 prefix/postfix；升级 UMM 时需复验 |
| Steam 集成 | 本机未安装 Steam，`SteamAPI_Init()` 失败但游戏可运行，成就/云存档不可用（与本分析无关） |
| 未覆盖 | 未分析 IL2CPP 构建、未分析网络/联机逻辑、未验证成就写入路径 |

## 11. 附录

| 文件 | 说明 |
|---|---|
| `src\Assembly-CSharp\*.cs` | 492 个反编译源文件 |
| `umm_src\` | UnityModManager 0.22.15 反编译结果（API 核对用） |
| `mod\src\Main.cs` | 插件源码（211 行） |
| `mod\build.ps1` | 构建脚本 |
| `README.md` | 部署、还原与热键说明 |
