---
title: 一些真正有用的 AI 提示词与使用技巧
date: 2026-12-06
summary: 整理 X 上关于 AI Agent、AI 编程和科研的提示词与使用技巧，附原帖链接和可直接使用的示例。
tags: [AI, Agent, 提示词, 验证]
pinned: false
featured: false
---

# 一些真正有用的 AI 提示词与使用技巧

网上的提示词合集很多，但我觉得没必要把每次跟 AI 对话都搞成一篇招标书。现在的 SOTA 模型已经有相当不错的自主规划和执行能力。真正值得研究的，是怎么让它理解你想做什么，怎么让它知道自己做得对不对，以及怎么让它在你不盯着屏幕的时候依然能够把活干好。

这篇文章主要整理 X（Twitter）上一些高质量的分享。重点偏 Agent、AI Coding、科研和复杂任务，而不是角色扮演式的万能提示词。

## 一、Poteto（@poteto）

主页：[X](https://x.com/poteto)。如果你平时使用 Codex、Claude Code 或其他 Coding Agent，我比较推荐研究 Poteto 的方法。尤其是 Verification、形式化建模、Agent-friendly architecture 这几个方向。

### 1. 给 AI 一个足够大胆的目标

2026-11-28 · [原帖](https://x.com/poteto/status/2126754224843473374) · [初版检索来源](https://www.teapawt.net/poteto/status/2126754224843473374)

原文（短提示词）：

```text
make this 100x faster
```

```text
delete half the codebase without breaking anything
```

同一帖子还有两个值得尝试的方向。以下为**实用版（本文原创）**：

```text
检查项目中已修复的缺陷及其根因。归纳它们违反的系统性质，将这些性质转化为可自动运行的测试，覆盖正常、异常和边界输入。实际运行测试，确认它们能够识别相关缺陷。
```

```text
从实现和业务语义出发，提炼系统必须始终保持的不变量。对关键不变量建立可检验的规格，尽可能进行形式化验证；无法证明时，寻找反例并说明尚未解决的条件。
```

这四个目标的共同点是，不提前规定 AI 要怎么做，只规定它最终要做到什么。当然，100 倍是目标，不是保证。做性能优化时，先建立基线，最后比较真实测试结果；做代码删减时，保持行为和回归测试不变。

所以说，下次给AI的提示词，可以大胆一些，提速一百倍，渲染效果增强20倍！！！

Scale up, to the moon~

### 2. 给提示词加上 empirical

2026-11-29 · [原帖](https://x.com/poteto/status/2127183911050690606) · [初版检索来源](https://www.teapawt.net/poteto/status/2127183911050690606)

原文：

```text
be empirical
```

```text
prove empirically
```

意思就是让 AI 用实际证据支持判断。比如你让它优化一个物理仿真程序，它不能只告诉你新算法复杂度更低，得实际跑一遍 Benchmark，给出速度、误差、资源消耗的对比。注意，经验验证不是数学意义上的严格证明。

### 3. 当你不知道该怎么描述自己的需求时

2026-11-08 · [原帖](https://x.com/poteto/status/2119313621188849806) · [初版检索来源](https://www.teapawt.net/poteto/status/2119313621188849806)

原文：

```text
i lack the vocabulary to describe what i want
```

Poteto 在做游戏音乐和视频时，利用 pstack 的 `/sharpen` 帮助自己找到更准确的专业词汇，再使用 `/in-your-own-words` 检查 Agent 对目标的理解。制作视频时还先做了分镜和动态预演。

这对非专业领域尤其有用。你可能知道自己想要哪种感觉，却不知道那种动效、配色、构图或交互叫什么。完全可以先让 AI 帮你学会描述它。

### 4. 给隐含状态机建模

2026-11-08 · [原帖](https://x.com/poteto/status/2119521036660314339) · [初版检索来源](https://teapaw.org/poteto/status/2119521036660314339)

原文：

```text
use /create-formal-verification-skill to model these state machines, one skill per subsystem. and use /statechart to visualize my most important user flows
```

这条需要 pstack 的相应 Skill。

**实用版（本文原创，不依赖 pstack）：**

```text
识别项目中隐含的状态机，按子系统建立明确的状态、事件、转换和不变量规格。对关键流程开展形式化检查，寻找不可达状态、死锁和非法转换；绘制重要用户流程的状态图，并将规格与实际代码和测试结果对应起来。
```

让 AI 识别项目中隐含的状态转换，用形式化模型描述各子系统，再把重要的用户流程画出来。登录、支付、异步任务、跨网络消息都适合这套思路。不要把模型验证通过误认为实际代码没有 Bug，最好结合实际执行验证。

### 5. 精简 AGENTS.md、Skills 与规则文档

2026-12-03 · [提示词原帖](https://x.com/poteto/status/2128595523787431957) · [初版检索来源](https://www.teapawt.net/poteto/status/2128595523787431957)

原文节选：

```text
Then prove empirically what text actually earns its context window.
```

**实用版（本文原创）：**

```text
审计当前项目的 Agent 工作环境，以减少不必要的上下文负担、提高实际任务完成质量为目标。

找出影响 Agent 行为的规则、技能和说明，判断哪些是不可缺少的领域知识，哪些能够由类型约束、接口设计、静态分析或自动测试直接保证。为后者设计更可靠的工程机制。

在独立环境中选择有代表性的真实任务，预先确定评价指标，比较现有配置与精简配置的表现。考虑正确性、回归风险、执行成本和低频但关键的约束；不要因为某条规则在少数样本中未被触发就认定它无用。

根据证据提出删减、合并或迁移方案，实施经过验证的改动，保留必要的安全约束。交付改动前后的配置、实验记录、结果对比以及尚未验证的风险。
```

这里最有价值的是评估方法：不要凭感觉判断 AGENTS.md 有没有用。用相同任务跑不同规则配置，再看哪套效果好。建议先让 Agent 给出审计报告，在独立分支实验，人工确认后再删除文档。低频但关键的规则可能不会在小规模评测里出现，不能仅因没被调用就删掉。

### 6. 其他使用技巧

| 时间          | 技巧                                                        | 原帖                                                                                                               |
| ----------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 10-15       | pstack 入门：配置预算，根据任务调用严格执行模式，不知道选什么 Skill 时向工具求助。          | [链接](https://x.com/poteto/status/2110758136852385984)                                                            |
| 10-15       | 把只会告诉 Agent 不该怎么做的注释，尽可能变为更好的接口、类型约束或 lint 规则。            | [链接](https://x.com/poteto/status/2110149626133438732)                                                            |
| 10-15（转发推荐） | 重构代码，降低 Agent 理解与修改项目的难度。链接所指原帖发布时间早于本次窗口，10 月 15 日被再次推荐。 | [推荐帖](https://x.com/poteto/status/2110758136852385984) · [早期原帖](https://x.com/poteto/status/2106542593656111276) |
| 11-14       | 不要一味要求最小、最快的修补。临时方案容易被其他 Agent 当成项目惯例复制，必要时应当修复根因。        | [链接](https://x.com/poteto/status/2121646643124809848)                                                            |
| 12-01       | 能用事件触发的自动化，就不一定要用高频定时轮询。                                  | [链接](https://x.com/poteto/status/2127826975704088770)                                                            |
| 12-02       | 扩展专业词汇：游戏手感、交互延迟、容错、并发正确性等领域的术语，能帮助你提出更具体的目标。             | [链接](https://x.com/poteto/status/2128224903812006072)                                                            |

pstack：[源码与 Skills](https://github.com/cursor/plugins/tree/main/pstack)。

另外补一个时间范围外的经典提示词（9 月 29 日）：

```text
restate in your own words what you think my goals are and what the problem i'm trying to solve is
```

[原帖](https://x.com/poteto/status/2104744961904394699) · [初版检索来源](https://search.yahoo.co.jp/realtime/search/tweet/2104744961904394699?detail=1)

适合把一堆很乱的想法扔给 AI 后，在正式执行前检查一下它是不是理解对了。

## 二、数字生命卡兹克（@Khazix0918）

主页：[X](https://x.com/Khazix0918)。卡兹克的分享比较适合从实际需求出发搭建自己的工作流，尤其是把多个模型的优势拼到一起。

### 1. 最近两个月最常用的十条 Agent Prompt：原文短句与实用版

2026-11-16 · [十条提示词原帖](https://x.com/Khazix0918/status/2122268349707219333) · [初版检索来源](https://twiscan.com/zh_CN/x/Khazix0918/2122268349707219333)

原文（第 1 条）：

```text
从第一性原理出发，找到最本质原因，修复一下。
```

以下九条为**实用版（本文原创）**，对应初版整理出的九个方向；不是卡兹克的逐字原文。

### 2. 需求对齐

```text
在开始执行之前，找出会实质影响结果的未知信息和潜在歧义。根据已有上下文先消除能自行解决的问题，再询问真正必要的细节。结合我的目标、偏好和实际约束，提出三种有明显差异的可行方案，比较取舍，并说明推荐哪一种。
```

### 3. 重新定义问题

```text
暂时不要急于执行我的方案。分析我真正希望获得的结果，区分表面问题、底层成因和我预设的解决路径。检查问题是否被错误定义，识别未经证实的前提；如果有更值得解决的问题，说明理由并给出替代方向。
```

### 4. 多阶影响

```text
评估这项改动的直接与间接后果。沿着相关模块、数据流、用户行为和维护流程追踪可能的连锁反应，找出隐含依赖、复杂度转移和长期成本。依据实际影响调整方案，并设计能发现重要回归的验证方法。
```

### 5. 跨学科迁移

```text
抽象当前问题的核心结构，寻找其他学科或行业中与之同构或高度相似的问题。研究那些领域的成熟解法，说明它们为什么有效、成立条件是什么，以及迁移到这里时需要作出哪些调整。选择最有价值的方案，并验证它在当前场景中是否成立。
```

### 6. 对抗审查

```text
以独立审查者的身份挑战当前方案。主动寻找反例、边界条件、未证明的假设、相互矛盾的要求和可能导致失败的场景。按实际严重程度整理问题，并提供可执行的验证或修正方法。根据证据给出结论，不要为了反对而反对。
```

### 7. 清理历史包袱

```text
阅读项目相关的 Git 历史、关键提交、PR 和设计记录，重建重要架构决策的背景。判断哪些约束仍然有效，哪些只是过去条件下形成的临时方案。提出能够去除过时复杂度且保持现有功能的重构方案，实施前后进行回归验证。
```

### 8. 降低认知成本

```text
把自己当成第一次接手这个项目的工程师。实际追踪典型任务所经过的模块和数据流，记录理解过程中遇到的障碍。优先解决模糊命名、职责交叉、隐式依赖和缺乏价值的抽象，以降低理解与修改成本为目标，验证重构后行为没有意外变化。
```

### 9. 性能审计

```text
审查近期相关提交和 PR，查找可能增加运行时间、内存占用、网络请求、渲染开销或交互延迟的改动。先建立可复现的性能基线，定位真正的瓶颈，再进行优化。报告修改前后的实测结果，区分已经证实的问题与尚待验证的推测。
```

### 10. 项目复盘

```text
回顾本次项目中的缺陷、回滚、返工和错误判断，提炼重复发生的失败模式及其共同根因。优先将可以机械化检查的经验转成自动测试、静态规则或工作流约束，将需要专业判断的经验沉淀成简洁文档。验证新增机制能够预防相应问题，而不是只增加规则数量。
```

我最喜欢的是第 3、6、10 条。第 3 条是防止一开始做错方向，第 6 条是防止 AI 对自己过于自信，第 10 条则是为了让你的系统越用越好，而不是下次再犯同样的错误。

## 三、其他值得收藏的 20 条分享

这里不再限制两个月。以下既有短 Prompt，也有值得写进 Harness 的工作原则。对于仅有原文节选或方法论的条目，另外提供完整可执行的原创实用版。第 15 条仍只有线程索引，未确认独立原帖链接。

### 1. Matt Pocock：怎么让这个改动可验证？

2026-11-05 · [原帖](https://x.com/mattpocockuk/status/2118313863917564136) · [初版检索来源](https://teapawt.net/mattpocockuk/status/2118313863917564136)

原文：

```text
How do we make this change fully verifiable?
```

让 Agent 找到能够验证整个变更的方式，而不是随便跑几个单元测试就宣布完成。

### 2. Matt Pocock：先描述问题，再讨论解决方案

2026-11-09 · [原帖](https://x.com/mattpocockuk/status/2119888414736859356) · [初版检索来源](https://www.teapawt.net/mattpocockuk/status/2119888414736859356)

原文（作者给出的正面例子）：

```text
Admins can't currently see an overview of the important data in the app
```

先告诉 AI 用户缺乏什么，而不是一上来指定做一个带图表和筛选器的后台。这给了模型探索其他方案的空间。

### 3. Matt Pocock：用 AI 审计代码注释

2026-11-20 · [提示词原帖](https://x.com/mattpocockuk/status/2123798388227403983) · [初版检索来源](https://teapawt.net/mattpocockuk/status/2123798388227403983)

原文节选：

```text
Take a look at every code comment in <my codebase | this section of the code>.
```

将注释按作用分类，处理重复、过时、掩盖糟糕实现的注释，保留重要设计决策的记录。对于科研代码，不要因此删除数学推导或关键假设。

**实用版（本文原创）：**

```text
审计指定范围内的代码注释。找出描述显而易见行为、与实现不符、重复文档或掩盖复杂设计的注释；保留重要意图、约束、数学推导及无法由代码直接表达的决策。必要时改进实现本身，逐项验证修改没有改变预期行为。
```

### 4. Matt Pocock：设计自己的软件工厂

2026-10 · [原帖](https://x.com/mattpocockuk/status/2113196247964074322) · [初版检索来源](https://wiki.hezekai.com/sources/articles/mattpocock-software-factory)

原文：

```text
/grill-me on how a /software-factory might help us
```

用 Skill 对自动化软件生产工作流做需求访谈，判断它是否适合自己，并找出缺失的基础设施。

### 5. Matt Pocock：Home Repo

2026-11-10 · [原帖](https://x.com/mattpocockuk/status/2120260969750540327) · [初版检索来源](https://www.teapawt.net/mattpocockuk/status/2120260969750540327)

原文节选：

> I have a single repo (the home) where all of my skills, steering files, wiki etc live.

将多个项目共享的 Skills、规则、知识库集中维护，再通过明确的路径引用不同项目。跨仓库操作仍应限制权限和修改范围。

**实用版（本文原创）：**

```text
设计一个集中维护跨项目 Agent 资源的仓库。整理通用技能、工作规则、知识资料和项目索引，明确哪些配置应在各项目独立维护。提供清晰的引用关系、访问权限、版本控制和更新机制，避免无关信息进入每次任务的上下文。
```

### 6. Addy Osmani：扩大目标

2026-11-28 · [原帖](https://x.com/addyosmani/status/2126789804600029549) · [初版检索来源](https://www.teapawt.net/addyosmani/status/2126789804600029549)

原文节选：

> aim higher with agents than feels reasonable.

尝试把小任务升级为更有价值的整体目标。模型能力上升后，之前觉得不值得投入时间的方案可能已经变得可行。

**实用版（本文原创）：**

```text
重新评估这个目标的价值和可能上限。探索过去因成本或技术限制而没有尝试的方案，选择一个具有显著价值的进取目标，在实际资源约束内尽可能完成并给出验证证据。
```

### 7. Addy Osmani：性质测试

2026-10-05 · [原帖](https://x.com/addyosmani/status/2106995301802541481) · [初版检索来源](https://teapawt.net/addyosmani/status/2106995301802541481)

原文：

> Example tests say what should happen; properties say what must not.

普通测试检查具体例子，性质测试检查一类输入下必须保持的不变量。例如能量守恒、数组排序后元素集合不变、往返编码后数据一致等。

**实用版（本文原创）：**

```text
识别当前模块在广泛输入条件下应当保持的不变量。将这些性质转化为可自动执行的性质测试，覆盖边界条件与随机输入；保留必要的具体例子测试，确认测试能够发现实际错误。
```

### 8. Addy Osmani：不要为多 Agent 而多 Agent

2026-10-27 · [原帖](https://x.com/addyosmani/status/2114967833708732607) · [初版检索来源](https://teapawt.net/addyosmani/status/2114967833708732607)

原文节选：

> Before adding another subagent ask what problem it's solving.

需要独立上下文、任务并行或者特殊工具能力时才拆分 Agent。其他时候，简单的工具和 Skill 可能更有效。

**实用版（本文原创）：**

```text
在增加子 Agent 前，说明它所解决的具体问题、需要独立上下文的理由和预期收益。若直接执行或使用工具更简单可靠，就采用更轻的方式。
```

### 9. Boris Cherny：把 Claude 当成同事沟通

2026-10-06 · [原帖](https://x.com/bcherny/status/2107565388250874193) · [初版检索来源](https://www.teapawt.net/bcherny/status/2107565388250874193)

原文节选：

> Talk to Claude the way you would a coworker.

重点讲清任务、愿意投入的资源，以及最终如何验证结果。没必要把所有任务都预先写成僵硬的步骤。

**实用版（本文原创）：**

```text
把这个项目当作你独立负责的工程任务。理解背景和目标，在约束范围内自主选择实现方式，遇到关键不确定性时主动解决，最终用实际验证证明交付满足要求。
```

### 10. Boris Cherny：要求 AI 证明自己做对了

2026-01-31 · [团队技巧原帖](https://x.com/bcherny/status/2017742741636321619) · [初版检索来源](https://www.tigzig.com/post/claude-code-top-10-tips-from-boris-cherny.html)

原文（短提示词）：

```text
Prove to me this works
```

同一帖子也建议让 Agent 根据新的认识重做不够优雅的实现、并行开展独立任务，以及将反复出现的经验沉淀成可复用机制。

### 11. Boris Cherny：用 Lean 和 TLA+ 寻找程序 Bug

2026-09-22 · [原帖](https://x.com/bcherny/status/2102543349102338309) · [初版检索来源](https://teapawt.net/bcherny/status/2102543349102338309)

原文节选：

> I sometimes combine Lean and TLA+ to look for issues around data flow, concurrency, and state mgmt.

给关键算法、并发逻辑、状态转换建立形式化规格。特别适合那些单靠阅读几万行代码很难找到的边界错误。

**实用版（本文原创）：**

```text
识别当前系统中高风险的数据流、并发操作和状态转换。为关键部分建立形式化规格，选择适合的证明或模型检查工具，寻找反例、竞态条件和不一致状态。将模型的结论与实际实现交叉核对。
```

### 12. Andrej Karpathy：让 AI 围绕成功标准迭代

2026-01-26 · [原帖](https://x.com/karpathy/status/2015883857489522876) · [初版检索来源](https://ericmjl.github.io/autolearn-knowledge-graph/Raw-Sources/karpathy-on-coding-with-claude-and-leverage-x-post)

原文：

> Don’t tell it what to do, give it success criteria and watch it go.

让模型先建立验证标准，再自行迭代。在科研里同样适用，比如定义误差、稳定性和收敛指标，而不是指定它必须使用某一种数值算法。

**实用版（本文原创）：**

```text
以我给出的目标和成功标准为依据，自主设计和迭代方案。建立独立的验收机制，用真实运行结果判断进展，直到满足目标或能够明确说明尚未满足的条件。
```

### 13. Andrej Karpathy：让 AI 维护个人知识库

2026-04 · [原帖](https://x.com/karpathy/status/2039805659525644595) · [作者的 Idea File](https://gist.github.com/karpathy/442a6bf555914893e9891c11519de94f) · [初版检索来源](https://followaibuilders.com/builders/andrejkarpathy)

原文节选：

> using LLMs to build personal knowledge bases for various topics of research interest.

将论文、文章、数据和代码等放在原始资料目录，由 Agent 编译、维护相互关联的 Markdown 知识库。原始资料保持独立，以便随时检查来源。

**实用版（本文原创）：**

```text
以原始资料为依据构建可持续维护的研究知识库。保留来源文件，提炼概念、结论、证据和相互关系，建立清晰的交叉链接与索引。对关键主张标注来源，区分事实、推测和未解决问题。新增资料时更新已有知识，而不是不断堆积重复笔记。
```

### 14. Thariq：Verification Skill 值得花时间制作

2026-03-17 · [原帖](https://x.com/trq212/status/2033949937936085378) · [初版检索来源](https://gist.github.com/Danm72/467f6d6cd193d19c0042371866d53b75/803ccc80ea7e2bb0565905d69dcf6173d8903641)

原文：

> It can be worth having an engineer spend a week just making your verification skills excellent.

让 Agent 能够自己操作浏览器、获取测试结果、检查系统状态。验证工具的价值可能远大于几十条自然语言提醒。

**实用版（本文原创）：**

```text
为本项目构建一套可复用的验证技能，让 Agent 能自主启动应用、执行真实用户操作、检查结果并记录证据。考虑关键回归、异常场景和性能指标，实际测试这套验证机制，并补齐发现的盲区。
```

### 15. Thariq：用 Agent 自己生成可视化作品

2025-11-13 · [作者线程索引及核对文本](https://threadreaderapp.com/user/trq212) · [作者 X 主页](https://x.com/trq212)

原文（示例 Prompt）：

```text
use the frontend design skill. Create a music player app.
```

指定合适的 Skill，再给出简明目标。此条的完整原帖状态链接未能单独确认，保留线程索引，不猜测帖子 ID。

### 16. Muratcan Koylan：给 Agent 明确的退出条件

2026-10-12 · [原帖](https://x.com/muratcan/status/2109461913323126895) · [初版检索来源](https://teapawt.net/muratcan/status/2109461913323126895)

原文节选：

> Pair every "keep going" with a gate.

除了告诉模型继续做，还应该明确什么算真正完成。若只要求测试通过，Agent 可能通过修改测试本身来满足条件。验证标准要能够识别这种假完成。

**实用版（本文原创）：**

```text
持续推进当前任务，但以独立、可执行的验收标准作为退出条件。不要为了满足指标而削弱测试或改变目标。记录证据，达到验收条件后结束；若遭遇无法突破的障碍，明确说明原因和剩余问题。
```

### 17. David（@dzhng）：设计 Loop

2026-06 · [原帖](https://x.com/dzhng/status/2063931263312892406)

原文：

> You should be designing loops that prompt your agents.

将人工反复发消息的过程改造成自动运行、校验、记录结果并再次尝试的循环。要设置资源限制与退出条件。

**实用版（本文原创）：**

```text
将本任务改造成可重复运行的自动化循环：获取当前状态、选择最有价值的下一步、执行、独立验证并记录结果。根据反馈更新后续行动，设置时间与资源预算、失败恢复策略和明确的停止条件。
```

### 18. Ethan Mollick：挑战模型的创造上限

2026-11-17 · [原帖](https://x.com/emollick/status/2122755693191287009) · [初版检索来源](https://www.teapawt.net/emollick/status/2122755693191287009)

原文节选（作者描述的任务）：

```text
make a space elevator ride from scratch with Blender & Unity
```

别只用一个小网页来判断模型能做什么。用真正复杂、有多种技术与创意要求的作品来测试。但原帖也强调模型表现存在不均衡性。

**实用版（本文原创）：**

```text
使用 Blender 和 Unity 创作一个可交互的太空电梯乘坐体验。自主设计空间、叙事、视觉与运动表现，完成可实际运行的项目，并通过真实运行检查效果、交互与性能。
```

### 19. Ethan Mollick：把论文变成可以执行的研究方案

2026-11-12 · [原帖](https://x.com/emollick/status/2121001771103334743) · [初版检索来源](https://teapawt.net/emollick/status/2121001771103334743)

原文节选：

> It is a paper you can run.

作者分享的 Primer 项目把论文和构建系统的提示词联系起来，使 Agent 能根据研究内容复现或定制教育仿真工具。完整论文与开放提示词入口见[发布帖](https://x.com/emollick/status/2121001056637431873)。

**实用版（本文原创）：**

```text
阅读提供的论文和相关材料，把其中的模型或教育机制转化为可执行、可交互的仿真程序。明确科学假设、参数和输出，复现论文中的核心结果，并用独立验证区分已复现的结论与尚未验证的扩展。
```

### 20. 宝玉（@dotey）：按任务难度分配模型

2026-11 · [原帖](https://x.com/dotey/status/2122162706606121396) · [初版检索来源](https://www.teapawt.net/dotey/status/2122162706606121396)

原文节选：

> 主会话反而不需要特别强的模型

负责路由的模型不一定要最强，把主要算力分配到真正困难的执行任务。根据复杂度动态选择模型，还可以优化上下文缓存与会话成本。

**实用版（本文原创）：**

```text
根据任务难度、模型能力和执行成本动态分配工作。将常规调度和低复杂度任务交给合适的轻量模型，将关键推理、复杂实现和独立验证交给能力匹配的模型。实际评估结果质量和总成本，必要时调整路由。
```

## 四、看完这些分享之后，我觉得最值得学的是什么？

### Prompt：目标清晰，保留自由度

强模型适合明确目标、验收标准和必要约束，留出技术路线和创意空间。对于弱模型或者需要高度一致性的重复任务，再提供更具体的步骤和样例。不要把不同能力级别的模型用同一种方式管理。

### Verification：先想清楚怎么判断对错

对一个程序而言，可以是回归测试、Benchmark、性质测试和真实操作；对一个数学研究而言，可以是独立推导、反例搜索和 Lean；对物理仿真而言，可以是量纲分析、解析解对照、网格收敛和实验数据。

验证的标准尽可能独立于负责执行任务的 Agent。否则你可能得到一个非常会给自己打高分的系统。

### Harness：不要重复支付同一种错误的成本

如果每次都要告诉 AI 别犯同一个错误，就把这个问题沉淀成测试、自动化检查或者 Skill。只有无法通过更可靠的程序化手段表达的判断，才需要长期保留为文字规则。

### 人：继续学习专业知识

提示词的上限，往往受到你对问题的理解限制。知道什么叫数值稳定性、状态机、渐进披露或者预感知延迟，你才有可能要求 AI 做出对应的东西。AI 可以帮助你扩展知识的边界，但你仍然需要决定什么问题值得解决，什么结果算好。

工具会换，模型会换，今天的许多提示词可能几个月后就不再需要。但提出有价值的问题、设计可靠的验证方法、构建可复用的工作流程，这些能力不会那么快过时。
