"use client";

import { isComposingKey } from "../../lib/keyboard";
import {
  ArrowRight,
  ArrowUpRight,
  Calculator,
  ChevronDown,
  CircleAlert,
  CircleDollarSign,
  CircleHelp,
  Edit3,
  Eye,
  FileCheck2,
  FileInput,
  FileSpreadsheet,
  FileText,
  CornerDownLeft,
  History,
  LayoutList,
  ListChecks,
  Lock,
  MessageSquareText,
  SlidersHorizontal,
} from "lucide-react";
import { useMemo, useState } from "react";
import { ParameterLedger, type ParamField } from "../../components/params";
import { fullQuotePermissions, type QuotePermissions } from "../../lib/workbench/permissions";
import { extractionDimLabels, sourceKindLabels, sourceRoleLabels, type ParseResult, type ParsedFact } from "../../lib/workbench/sources";
import {
  adjustedTotal,
  effectiveStatus,
  formatCny,
  groupBreakdown,
  hasAdjustments,
  lineAmount,
  lineUnitPrice,
  quoteLineStatusLabels,
  quotePackageLabels,
  summarizeByCategory,
  summarizeLines,
  type ManualPrice,
  type QuoteAdjustments,
  type QuoteCategorySummary,
  type QuoteLine,
} from "../../lib/workbench/quoteLines";
import { dmpkGroupsFor, initialDmpkFields, type DmpkField } from "./fields";
import { DmpkPackageCards } from "./packageBlocks";
import type { ExtraPackage } from "./quoteLineFixtures";
import type { AnimalGroupFact, CollectionEventFact } from "./pricing/facts";
import {
  resolveInspectorPanels,
  type InspectorContentState,
  type InspectorPanelRegistry,
  type ResolvedInspectorPanel,
} from "../../components/workbench-inspector/WorkbenchInspector";
import { AnnotatedQuote } from "../../components/workbench-shell/AnnotatedQuote";
import { noteAnchorToField } from "./noteFieldMap";
import { quoteAnchorLabel, quoteCurrentValue, quoteNoteSeverityLabel, type QuoteNote } from "../../lib/workbench/quoteData";

export type DmpkInspectorStage = "idle" | "thinking" | "collecting" | "ready" | "generating" | "generated";
export type DmpkInspectorGroup = "animal" | "procedure" | "assay" | "delivery";

export type DmpkInspectorField = {
  id: string;
  label: string;
  value: string;
  required: boolean;
  group: DmpkInspectorGroup;
};

export type DmpkInspectorContext = {
  stage: DmpkInspectorStage;
  fields: DmpkInspectorField[];
  activeGroup: DmpkInspectorGroup;
  projectName: string;
  taskTitle: string;
  requestText: string;
  openGroups: Record<DmpkInspectorGroup, boolean>;
  onToggleGroup: (group: DmpkInspectorGroup) => void;
  errorMessage?: string;
  onEditField: (fieldId: string) => void;
  animalGroups?: AnimalGroupFact[];
  onAnimalGroupsChange?: (groups: AnimalGroupFact[]) => void;
  collectionEvents?: CollectionEventFact[];
  onCollectionEventsChange?: (events: CollectionEventFact[]) => void;
  editingFieldId?: string | null;
  onPreviewArtifact: (kind: "word" | "excel") => void;
  onPreviewQuotation: () => void;
  /** 面板只负责说清楚：要改什么就把现成的话填进 composer，由对话完成修改 */
  onDraftMessage: (text: string) => void;
  /* 被退回的那一版带回来的批注。空数组＝这一单没被退回过，
     「退回批注」那个 tab 也就不存在。 */
  reworkNotes: QuoteNote[];
  /* 这条会话读过的来源。「输入材料」列它们和读出来的事实，
     「报价规则」列其中没有价目的那几项。没传就是没传过文件。 */
  sources?: ParseResult[];
  /* 确认状态：文件认出来的（recognized）还是人点过头的（confirmed）。
     台账只标前者——多数行都是确认过的，每行挂「已确认」等于什么都没说。 */
  fieldStatus?: Record<string, "recognized" | "confirmed">;
  /* 报价行与手动单价。行从事实推出来的，手动价按行 id 记在会话里；
     「报价明细」按工作包列行、小计、总额，「费用明细」弹窗读同一份。 */
  quoteLines?: QuoteLine[];
  manualPrices?: Record<string, ManualPrice>;
  /** 按组明细的组标签（组 id → 「2 组 · 3 mg/kg · 核心 2 只」）。没有就按 id 显示。 */
  groupLabels?: Record<string, string>;
  /* 正在改价的那一行。引导卡上写着「右栏会同步」，这就是同步的那一半：
     它所在的板块自动展开、行点亮，人能当场看见自己在改账上的哪一笔。 */
  highlightLineId?: string | null;
  /* 积木：人在主板块之外再搭的板块。台账下面每个命中的板块一张卡，「再搭一块」在最底下。 */
  extraPackages?: ExtraPackage[];
  onAddPackage?: (pkg: ExtraPackage) => void;
  onRemovePackage?: (pkg: ExtraPackage) => void;
  onSetManualPrice?: (lineId: string, price: number) => void;
  onClearManualPrice?: (lineId: string) => void;
  /* 人工调整项：折扣、其他费用。作用在合计上，只在本单（P0 第五层）。 */
  adjustments?: QuoteAdjustments;
  onSetAdjustment?: (kind: keyof QuoteAdjustments, value: number | null) => void;
  /* 出过的那版跟眼前的参数 / 单价对不上了。改单价不经过参数卡，
     「重新生成」的出口就在报价结果的版本卡上。 */
  quoteStale?: boolean;
  onRegenerate?: () => void;
  /* 「核对已有信息并重新计算」：人说「我说过了」时回去翻材料和对话。 */
  onRecheck?: () => void;
  /* 权限（演示级，壳层按账号级别推）：板块里的改价 / 补价给不给，完整价目表那扇门
     是按钮还是一行说明。会话单独渲染时是全开。 */
  permissions?: QuotePermissions;
  /* 完整价目表那扇门（2026-09-21 会议共识 2：价目表不进对话，独立入口）。 */
  onOpenCatalog?: () => void;
  /* 去后台某一页。走壳层的状态、不走 window.location——整页导航会把会话全丢掉。 */
  onOpenBackOffice?: (tab: "prices" | "rules" | "parameters" | "templates") => void;
  reworkBy?: string;
  reworkAt?: string;
  reworkReason?: string;
  /* 这一栏放不放得下报价单那张纸。
     **不等于「面板全屏了」**：并列之后，全屏时每一列还是三五百像素，
     纸摆进去照样读不了。放不下就只显示批注列表——列表窄了仍然读得了。 */
  expanded?: boolean;
  /* 这一单出过几版报价。返工场景里「出过第二版」本身就是要给人看的信息。 */
  quoteVersions: { id: string; label: string; at: string; origin: string }[];
};

/** 价目表当前发布版本。改价时要把它写在原价旁边——人得知道自己改的是哪一版的价。 */
const CATALOG_VERSION = "v1.0.13";

const groupLabels: Record<DmpkInspectorGroup, string> = {
  animal: "动物",
  procedure: "实验",
  assay: "检测",
  delivery: "报告与交付",
};

const stageLabels: Record<DmpkInspectorStage, string> = {
  idle: "等待任务描述",
  thinking: "识别报价意图",
  collecting: "补全报价参数",
  ready: "等待报价确认",
  generating: "生成报价产物",
  generated: "报价已生成",
};

const withError = (
  context: DmpkInspectorContext,
  state: InspectorContentState = "populated",
): InspectorContentState => context.errorMessage ? "error" : state;

const dmpkInspectorPanelRegistry: InspectorPanelRegistry<DmpkInspectorContext> = [
  {
    id: "parameters",
    /* 进度已经在面板内容的标题行给了，tab 上不再重复一遍 */
    label: "参数收集",
    icon: SlidersHorizontal,
    primary: true,
    defaultWhen: (context) => context.stage !== "generated",
    state: (context) => withError(context),
    render: (context) => <ParametersPanel context={context} />,
  },
  {
    id: "process",
    label: "处理过程",
    icon: ListChecks,
    state: (context) => withError(
      context,
      context.stage === "thinking" || context.stage === "generating" ? "loading" : "populated",
    ),
    errorMessage: "处理过程暂时不可用",
    render: (context) => <ProcessPanel context={context} />,
  },
  {
    id: "materials",
    label: "输入材料",
    icon: FileInput,
    state: (context) => withError(context),
    errorMessage: "输入材料暂时不可用",
    render: (context) => <MaterialsPanel context={context} />,
  },
  {
    id: "gaps",
    label: "风险与缺失项",
    icon: CircleAlert,
    available: (context) => context.fields.some((field) => field.required && !field.value),
    state: (context) => withError(context),
    errorMessage: "缺失项检查暂时不可用",
    render: (context) => <GapsPanel context={context} />,
  },
  {
    /* 2026-09-21 会议定的右栏正主：按板块列「待测物 / 检测方法 / 数量 / 单价」，
       单价旁就是改价——临时调价的唯一路径。来源、公式、规则一概不在这儿，
       要看去「报价明细」和「报价规则」。有行就有它，行从字段推，填一项亮一行。 */
    id: "sections",
    label: "报价板块",
    icon: LayoutList,
    primary: true,
    expandable: true,
    available: (context) => Boolean(context.quoteLines?.length),
    defaultWhen: (context) => Boolean(context.quoteLines?.length) && context.stage !== "generated",
    state: (context) => withError(context),
    errorMessage: "报价板块暂时不可用",
    render: (context) => <QuoteSectionsPanel context={context} />,
  },
  {
    /* 原来叫「计算依据」，只在参数齐了之后才有。现在它是一张账：
       读完方案条件齐的行就先计价，所以有行就开，不等参数齐。
       没读过方案的会话没有行，还是原来那三行规则摘要。 */
    id: "evidence",
    label: "报价明细",
    icon: Calculator,
    expandable: true,
    available: (context) => Boolean(context.quoteLines?.length) || ["ready", "generating", "generated"].includes(context.stage),
    state: (context) => withError(context),
    errorMessage: "报价明细暂时不可用",
    render: (context) => context.quoteLines?.length
      ? <QuoteLinesPanel context={context} />
      : <EvidencePanel onPreview={context.onPreviewQuotation} />,
  },
  {
    id: "artifacts",
    label: "报价结果",
    icon: FileCheck2,
    primary: true,
    expandable: true,
    available: (context) => context.stage === "generated",
    defaultWhen: (context) => context.stage === "generated",
    state: (context) => withError(context),
    errorMessage: "报价结果暂时不可用",
    render: (context) => <ArtifactsPanel context={context} onPreview={context.onPreviewArtifact} />,
  },
  /* 「报价规则」tab 撤了（2026-09-21 晚）：它剩下的两条规则折进「报价板块」底部，
     没有价目的项板块里一行一个「待补价」，全局去处就是价目表那扇门。 */
  {
    /* 退回批注。它不是「过程」也不是「结果」，是一份**要照着改的参照**。
       给它自己的 tab，并且在退回场景里默认和参数收集并排成两列——
       读批注和改参数要同时在眼前，来回切标签等于让人拿脑子记。 */
    id: "rework",
    label: "退回批注",
    icon: CornerDownLeft,
    primary: true,
    expandable: true,
    available: (context) => context.reworkNotes.length > 0,
    state: (context) => (context.reworkNotes.length ? withError(context) : "empty"),
    emptyMessage: "本版没有退回批注",
    errorMessage: "退回批注暂时不可用",
    render: (context) => <ReworkPanel context={context} />,
  },
  {
    id: "review",
    label: "审核记录",
    icon: History,
    expandable: true,
    available: (context) => context.stage === "generated",
    state: (context) => withError(context, "empty"),
    emptyMessage: "暂无审核记录",
    errorMessage: "审核记录暂时不可用",
    render: () => null,
  },
];

export function getDmpkInspectorPanels(context: DmpkInspectorContext): ResolvedInspectorPanel[] {
  return resolveInspectorPanels(dmpkInspectorPanelRegistry, context);
}

/**
 * 退回批注面板。
 *
 * 三样东西怎么摆
 * ----------------------------------------------------------------------
 * 赵敏要跑的这一圈是：**读批注 → 找到那一格 → 改 → 确认**。
 * 涉及三个面：批注与原文、参数收集、对话。它们不是三个平级的栏——
 *
 *   批注 + 原文   是**参照**，从头到尾都得看着
 *   参数收集       是**动手的地方**
 *   对话           是**落笔的地方**（确认发生在这里）
 *
 * 所以右侧面板并成两列：左列参照（批注列表），右列动手（参数收集）；
 * 对话和输入框始终在中间那一路，落笔就在那儿。三样同屏，谁也不用切走。
 *
 * 原件那张纸不在这里——它太宽，320 到 400 的一列摆不下。
 * 要核对原文时把它铺成中间的画布（只读），核完收起来接着改。
 *
 * 最要紧的一条：**批注和参数之间的对应关系要画出来，不能靠人记。**
 * 能映射到参数的批注，卡上直接给「去改这一项」；映射不到的（比如表述类），
 * 给「在对话里说明」，把话填进输入框。两套词表本来就不一一对应，
 * 与其假装对得上，不如把对不上的那几条明说。
 */
function ReworkPanel({ context }: { context: DmpkInspectorContext }) {
  const blocking = context.reworkNotes.filter((note) => note.severity === "blocking").length;
  return (
    <div className={`dmpkReworkPanel${context.expanded ? " isExpanded" : ""}`}>
      <PanelIntro
        title={`${context.reworkBy ?? "审批人"} 退回了这一版`}
        meta={`${context.reworkAt ?? ""} · 共 ${context.reworkNotes.length} 条批注${blocking ? `，其中 ${blocking} 条必须修订` : ""}`}
      />
      {context.reworkReason ? <p className="dmpkReworkReason">{context.reworkReason}</p> : null}

      {/* 一个平面：左边报价单，右边批注栏。跟 QA 审核台同一个形状。

          **这一栏是说明书，不是操作台。** 批注上没有任何动作按钮——
          它的全部职责是让人看清「哪一行、错在哪、该是多少」，
          改这件事发生在右侧参数收集里，由人自己点。
          在这儿再放一颗「去改」，等于给了第二条改的路径，
          而两条路径迟早会对不上。 */}
      <AnnotatedQuote notes={context.reworkNotes} className="isPanel" />

      {/* 一列放不下报价单那张纸，但**批注本身放得下**。
          原来这儿只剩标题和驳回理由，等于告诉人「有 3 条批注」却不给看，
          还得先摊开画布才知道是哪 3 条——而现在并列之后，
          这份列表就是左列的正文，是这一屏最常看的东西。 */}
      <ul className="dmpkReworkList">
        {context.reworkNotes.map((note) => (
          <li key={note.anchorId} className={`is-${note.severity}`}>
            <span className="dmpkReworkListHead">
              <i className={`quoteNoteSev is-${note.severity}`}>{quoteNoteSeverityLabel[note.severity]}</i>
              <strong>{quoteAnchorLabel(note.anchorId)}</strong>
            </span>
            {note.suggested ? (
              <span className="quoteNoteDiff">
                <s>{quoteCurrentValue(note.anchorId) || "—"}</s>
                <ArrowRight size={11} aria-hidden="true" />
                <b>{note.suggested}</b>
              </span>
            ) : null}
            <p>{note.text}</p>
            <span className="quoteNoteBy">{note.author} · {note.authorRole} · {note.at}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ProcessPanel({ context }: { context: DmpkInspectorContext }) {
  const steps = [
    ["读取任务上下文", context.projectName, true],
    ["识别 DMPK 报价类型", "匹配报价数字同事", context.stage !== "idle"],
    ["核对计价关键字段", `${context.fields.filter((field) => field.value).length}/${context.fields.length} 项已确认`, ["collecting", "ready", "generating", "generated"].includes(context.stage)],
    ["生成并校验报价产物", "Word 与 Excel 金额一致", context.stage === "generated"],
  ] as const;

  return (
    <div className="dmpkInspectorList">
      <PanelIntro title={stageLabels[context.stage]} meta={context.taskTitle} />
      {steps.map(([title, meta, done], index) => (
        <div className="dmpkInspectorStep" key={title}>
          <span className={done ? "done" : index === steps.findIndex((step) => !step[2]) ? "active" : ""} />
          <div><strong>{title}</strong><small>{meta}</small></div>
        </div>
      ))}
    </div>
  );
}

/* 台账搬到了 components/params/ParameterLedger——跟肿瘤报价共用同一份。
   DMPK 十四项全是必填，所以按必填算进度和原来按全量算是同一个数。
   台账三张卡（基础 / 主板块 / 交付）下面，主板块之外命中的板块各长一张同样的卡（积木），
   最底下「再搭一块」。 */
function ParametersPanel({ context }: { context: DmpkInspectorContext }) {
  const fields = context.fields as DmpkField[];
  const lines = context.quoteLines ?? [];
  return (
    <ParameterLedger
      groups={dmpkGroupsFor(fields)}
      fields={context.fields as ParamField[]}
      openGroups={context.openGroups}
      editingFieldId={context.editingFieldId}
      statusOf={context.fieldStatus ? (fieldId) => context.fieldStatus?.[fieldId] : undefined}
      onToggleGroup={(groupId) => context.onToggleGroup(groupId as DmpkInspectorGroup)}
      onEditField={context.onEditField}
      /* 工作包挂在「检测」组里：检测类型定的是主包，方案里读出的 / 人再搭的各一行，
         「再搭一块」也在这儿——工作包就是"检测项目"这一维的多选，不是第五类。
         组折着的时候，标题后面写一句「PK / TK · TOX」，人知道里面挂着什么。 */
      groupHint={(groupId) => {
        if (groupId !== "assay" || !lines.length) return undefined;
        const labels = summarizeLines(lines, context.manualPrices ?? {}).packages.filter((pkg) => pkg.id !== "animal" && pkg.id !== "report").map((pkg) => pkg.label.replace(" 样品采集", ""));
        return labels.length ? labels.join(" · ") : undefined;
      }}
      groupExtra={(groupId) => groupId === "animal" && context.animalGroups?.length ? (
        <AnimalGroupsEditor groups={context.animalGroups} onChange={context.onAnimalGroupsChange} />
      ) : groupId === "procedure" && context.collectionEvents?.length ? (
        <CollectionEventsEditor events={context.collectionEvents} groups={context.animalGroups ?? []} onChange={context.onCollectionEventsChange} />
      ) : groupId === "assay" && lines.length ? (
        <DmpkPackageCards
          summary={summarizeLines(lines, context.manualPrices ?? {})}
          fields={fields}
          manualPrices={context.manualPrices ?? {}}
          extraPackages={context.extraPackages ?? []}
          onAddPackage={context.onAddPackage}
          onRemovePackage={context.onRemovePackage}
          onEditField={context.onEditField}
        />
      ) : groupId === "delivery" && lines.length ? (
        <PricingGovernanceSummary lines={lines} />
      ) : null}
    />
  );
}

function PricingGovernanceSummary({ lines }: { lines: QuoteLine[] }) {
  const unresolved = lines.filter((line) => line.status !== "priced");
  return (
    <section className="dmpkPricingGovernance">
      <header><div><strong>DMPK 计价规则 2.0</strong><small>USD · 实际量与计费量分开 · 系数可追溯</small></div><span className={unresolved.length ? "isWarning" : "isReady"}>{unresolved.length ? `${unresolved.length} 项待确认` : "可生成正式报价"}</span></header>
      <ul>
        <li><span>地区系数</span><b>亚太 1.3 · 欧美 1.5 · 硬成本不乘</b></li>
        <li><span>样品检测</span><b>保底、按板、阶梯价按任务执行</b></li>
        <li><span>输出币种</span><b>USD · 人民币价按 6.5 换算</b></li>
      </ul>
      {unresolved.length ? <div className="dmpkPricingPending"><strong>正式报价门禁</strong>{unresolved.slice(0, 4).map((line) => <p key={line.id}><span>{line.service}</span><em>{line.reason ?? "计价信息待确认"}</em></p>)}{unresolved.length > 4 ? <small>另有 {unresolved.length - 4} 项，请到报价明细查看</small> : null}</div> : null}
    </section>
  );
}

function CollectionEventsEditor({ events, groups, onChange }: { events: CollectionEventFact[]; groups: AnimalGroupFact[]; onChange?: (events: CollectionEventFact[]) => void }) {
  const update = (id: string, patch: Partial<CollectionEventFact>) => onChange?.(events.map((event) => event.id === id ? { ...event, ...patch } : event));
  const remove = (id: string) => onChange?.(events.filter((event) => event.id !== id));
  const add = () => onChange?.([...events, { id: `collection-${Date.now()}`, label: "新增采血", kind: "blood", timepoint: "待填写", groupIds: groups.map((group) => group.id), animalCount: groups.reduce((sum, group) => sum + group.animalCount, 0) || 1, purposes: ["pk"] }]);
  const togglePurpose = (event: CollectionEventFact, purpose: "pk" | "tk") => {
    const purposes = event.purposes ?? [];
    update(event.id, { purposes: purposes.includes(purpose) ? purposes.filter((item) => item !== purpose) : [...purposes, purpose] });
  };
  return (
    <section className="dmpkCollectionEvents">
      <header><div><strong>物理采集事件</strong><small>一次采集可同时服务 PK/TK，采集费只生成一行</small></div>{onChange ? <button type="button" onClick={add}>添加事件</button> : null}</header>
      <div className="dmpkCollectionEventList">
        {events.map((event) => (
          <div className="dmpkCollectionEventRow" key={event.id}>
            <div className="dmpkCollectionEventFields">
              <input aria-label="采集名称" value={event.label} disabled={!onChange} onChange={(input) => update(event.id, { label: input.target.value })} />
              <input aria-label={`${event.label}时点`} value={event.timepoint} disabled={!onChange} onChange={(input) => update(event.id, { timepoint: input.target.value })} />
              <label><input aria-label={`${event.label}实际采集次数`} type="number" min={1} value={event.animalCount} disabled={!onChange} onChange={(input) => update(event.id, { animalCount: Math.max(1, Number(input.target.value) || 1) })} /><span>次</span></label>
            </div>
            <div className="dmpkCollectionPurposes"><span>服务任务</span>{(["pk", "tk"] as const).map((purpose) => <button type="button" key={purpose} className={event.purposes?.includes(purpose) ? "isOn" : ""} disabled={!onChange} onClick={() => togglePurpose(event, purpose)}>{purpose.toUpperCase()}</button>)}{event.purposes?.includes("pk") && event.purposes?.includes("tk") ? <em>共用一次采集</em> : null}{onChange && events.length > 1 ? <button className="isDanger" type="button" onClick={() => remove(event.id)}>删除</button> : null}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

function AnimalGroupsEditor({ groups, onChange }: { groups: AnimalGroupFact[]; onChange?: (groups: AnimalGroupFact[]) => void }) {
  const update = (id: string, patch: Partial<AnimalGroupFact>) => onChange?.(groups.map((group) => group.id === id ? { ...group, ...patch } : group));
  const remove = (id: string) => onChange?.(groups.filter((group) => group.id !== id));
  const add = () => {
    const index = groups.length + 1;
    onChange?.([...groups, { id: `group-${Date.now()}`, label: `${index} 组`, species: groups[0]?.species ?? "大鼠", animalCount: groups[0]?.animalCount ?? 1, role: "main", services: ["pk"] }]);
  };
  return (
    <section className="dmpkAnimalGroups">
      <header><div><strong>分组明细</strong><small>逐组数量参与动物费、饲养费和采样计算</small></div>{onChange ? <button type="button" onClick={add}>添加组</button> : null}</header>
      <div className="dmpkAnimalGroupList">
        {groups.map((group) => (
          <div className="dmpkAnimalGroupRow" key={group.id}>
            <input aria-label="组名" value={group.label} disabled={!onChange} onChange={(event) => update(group.id, { label: event.target.value })} />
            <input aria-label={`${group.label}种属`} value={group.species} disabled={!onChange} onChange={(event) => update(group.id, { species: event.target.value })} />
            <label><input aria-label={`${group.label}动物数`} type="number" min={1} value={group.animalCount} disabled={!onChange} onChange={(event) => update(group.id, { animalCount: Math.max(1, Number(event.target.value) || 1) })} /><span>只</span></label>
            <select aria-label={`${group.label}类型`} value={group.role} disabled={!onChange} onChange={(event) => update(group.id, { role: event.target.value as AnimalGroupFact["role"] })}><option value="main">主组</option><option value="satellite">卫星组</option></select>
            {onChange && groups.length > 1 ? <button className="isDanger" type="button" onClick={() => remove(group.id)} aria-label={`删除${group.label}`}>删除</button> : null}
          </div>
        ))}
      </div>
    </section>
  );
}

/** 本次命中的规则——只有规则，没有单价（单价在板块里改）。
    「报价规则」tab 撤了之后它们住在板块面板底部；draft 是点「改」时填进 composer 的现成句子。 */
const matchedRules = [
  { id: "region", label: "国内报价区域", meta: "不含跨境与加急附加", draft: "本次报价改用欧美区域计价" },
  { id: "template", label: "DMPK 复杂报价规则 2.0", meta: "美元明细 · 系数与硬成本分开", draft: "复核本次报价的地区系数和硬成本范围" },
];


/**
 * 输入材料：读过什么，读出了什么。
 *
 * 读到但没格子放的东西落在这里
 * ----------------------------------------------------------------------
 * 一份真实方案里有 7 个动物组、37 个采样事件、7 个分析方法——比十四项参数
 * 大得多。它们不进字段（模型不动），但人核对时得看得见：「它说 7 组，
 * 是哪 7 组」。所以每份来源下面挂它读出来的事实，只读，能展开。
 * 数量写在标题上，展开才是明细；37 行采样事件平铺在 320px 的一栏里
 * 是一堵墙，折成一行「37 项 · 479 份」才扫得动。
 */
function MaterialsPanel({ context }: { context: DmpkInspectorContext }) {
  const sources = context.sources ?? [];
  return (
    <div className="dmpkInspectorList">
      <PanelIntro title="当前任务上下文" meta={context.projectName} />
      {sources.map((source) => <SourceCard key={source.sourceId} source={source} />)}
      {context.requestText ? <InspectorInfoRow icon={FileText} title="用户需求" meta={context.requestText} /> : null}
      {!sources.length && !context.requestText ? <InspectorInfoRow icon={FileText} title="用户需求" meta="等待用户补充任务要求" /> : null}
      <InspectorInfoRow icon={FileSpreadsheet} title="项目资料" meta="当前项目文件 · 可调用" />
      <InspectorInfoRow icon={FileCheck2} title="报价规则" meta="组织规则 · 已发布版本" />
    </div>
  );
}

/* 事实按八维的序号排；没标维度的（聊天里的交付要求）排到最后，标签留空。 */
function sortFactsByDim(facts: ParsedFact[]): ParsedFact[] {
  return [...facts].sort((a, b) => (a.dim ?? 99) - (b.dim ?? 99));
}

function SourceCard({ source }: { source: ParseResult }) {
  const [openFactId, setOpenFactId] = useState<string | null>(null);
  const readable = source.role !== "unknown";
  const facts = sortFactsByDim(source.facts);
  const dimCount = facts.filter((fact) => fact.dim).length;
  return (
    <section className={`dmpkSourceCard${readable ? "" : " isUnread"}`}>
      <header>
        <FileInput size={16} aria-hidden="true" />
        <div>
          <strong>{source.sourceLabel}</strong>
          <small>{sourceKindLabels[source.kind]} · {readable ? sourceRoleLabels[source.role] : "尚未接入解析"}</small>
        </div>
      </header>
      {readable ? <p className="dmpkSourceTitle">{source.title}</p> : null}
      {/* 这份材料喂了哪几项参数、各从哪儿读的——「展示提取信息」那一半。
          值不在这儿改（改在台账），这儿只说来处。 */}
      {Object.keys(source.patch).length ? (
        <ul className="dmpkSourcePatchList">
          {Object.entries(source.patch).map(([fieldId, value]) => (
            <li key={fieldId}>
              <span>{initialDmpkFields.find((field) => field.id === fieldId)?.label ?? fieldId}</span>
              <strong>{value}</strong>
              {source.patchSources?.[fieldId] ? <em>{source.patchSources[fieldId].anchor}</em> : null}
            </li>
          ))}
        </ul>
      ) : null}
      {facts.length ? (
        <ul className="dmpkFactList">
          {/* 按八维归类的，先说清「读到了 8 维里的几维」——缺的那几维就是还没读到的。序号不显示（会上说形式上不好看），维度名保留。 */}
          {dimCount ? <li className="dmpkFactDimNote" aria-hidden="true">按八维提取 · 读到 {dimCount} / 8</li> : null}
          {facts.map((fact) => {
            const expandable = Boolean(fact.items?.length);
            const open = openFactId === fact.id;
            return (
              <li key={fact.id}>
                <button
                  type="button"
                  disabled={!expandable}
                  aria-expanded={expandable ? open : undefined}
                  onClick={() => setOpenFactId(open ? null : fact.id)}
                >
                  <span className="dmpkFactHead">
                    <strong title={fact.dim ? `八维 · ${extractionDimLabels[fact.dim]}` : undefined}>{fact.label}</strong>
                    {fact.anchor ? <em>{fact.anchor}</em> : null}
                  </span>
                  <small>{fact.summary}</small>
                  {expandable ? <ChevronDown size={13} className="dmpkFactChevron" aria-hidden="true" /> : null}
                </button>
                {open && fact.items ? (
                  <ol>{fact.items.map((item) => <li key={item}>{item}</li>)}</ol>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </section>
  );
}

function GapsPanel({ context }: { context: DmpkInspectorContext }) {
  const missingGroups = (Object.keys(groupLabels) as DmpkInspectorGroup[])
    .map((group) => ({
      group,
      fields: context.fields.filter((field) => field.group === group && field.required && !field.value),
    }))
    .filter((item) => item.fields.length > 0);

  return (
    <div className="dmpkInspectorList">
      <PanelIntro title={`${missingGroups.reduce((sum, item) => sum + item.fields.length, 0)} 项待补充`} meta="补齐后才能生成正式报价" />
      {missingGroups.map(({ group, fields }) => (
        <div className="dmpkInspectorIssue" key={group}>
          <div><strong>{groupLabels[group]}</strong><small>{fields.map((field) => field.label).join("、")}</small></div>
          <button type="button" aria-label={`补充${groupLabels[group]}`} onClick={() => context.onEditField(fields[0].id)}><Edit3 size={14} /></button>
        </div>
      ))}
      {/* 「这些我已经给过了」——让系统回去翻材料和对话，而不是让人再说一遍。
          找不回的它会明说，不假装找到。 */}
      {context.onRecheck ? (
        <button className="dmpkInspectorTextAction" type="button" onClick={() => context.onRecheck?.()}>这些信息已经提供过？核对已有信息并重新计算</button>
      ) : null}
    </div>
  );
}

/**
 * 报价板块（2026-09-21 会议定的右栏正主）。
 *
 * 右栏只做两件事：已收集参数的状态展示，和对应的单价
 * ----------------------------------------------------------------------
 * 按板块（PK / TOX / BA / ADA，配套的动物与报告排最后）分段，**板块可折叠**：
 * 段头一行写名字、几项、几项待定、小计——折着也读得出这个板块的状态。
 * 默认只展开一个：第一个有待定项的板块（要人动手的），都没有就展开第一个。
 *
 * 一段里一行一项服务，两行字：上一行是名字和「数量 × 单价」，下一行是待测物 · 检测方法。
 * 这就是会上点名的四要素。第一版是每行一张 2×2 的表——四个标签四个值，27 行下来
 * 整栏都是字，用户说太杂；标签去掉，靠位置说话。剂量组、核心 / 卫星这类描述性细节
 * 折进「报价明细」，不进这儿；来源、公式、规则同理。
 *
 * 改价是临时调价的唯一路径
 * ----------------------------------------------------------------------
 * 单价旁一支小铅笔，点开在行下面展开：先把原价和价目版本写出来，再让人填新价，
 * **点确认才落**（会上要的是「告知原价 → 输入新价 → 确认」这个闭环，失焦不落）。
 * 落下之后单价换成临时价，行下一行「临时价 · 原 USD X · 恢复」。只作用于这一单。
 *
 * 完整价目表不进对话
 * ----------------------------------------------------------------------
 * 底部一扇门去报价管理的标准价格。权限分级后置，这里只是账号切换器上的演示：
 * 审批人 / 负责人看到按钮，撰写人看到一行说明。
 */
/** 行上那枚问号钮的 title 要写「差的是哪一项」：字段 id → 台账上的标签，找不到就原样给。 */
function fieldLabelOf(context: DmpkInspectorContext, fieldId: string) {
  return context.fields.find((field) => field.id === fieldId)?.label ?? fieldId;
}

function QuoteSectionsPanel({ context }: { context: DmpkInspectorContext }) {
  const lines = context.quoteLines ?? [];
  const manualPrices = context.manualPrices ?? {};
  const summary = summarizeLines(lines, manualPrices);
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [draftPrice, setDraftPrice] = useState("");
  /* 人点过的板块记在这儿；没点过的按默认规则开合。这样新长出来的板块
     （比如补了方法之后多出一行待定）也能按「有待定就开」自己冒出来。 */
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  /* 人工调整项的就地编辑：正在改哪一项、草稿值 */
  const [editingAdjustment, setEditingAdjustment] = useState<keyof QuoteAdjustments | null>(null);
  const [draftAdjustment, setDraftAdjustment] = useState("");
  const adjustments = context.adjustments ?? {};
  const finalTotal = adjustedTotal(summary.total, adjustments);
  const permissions = context.permissions ?? fullQuotePermissions;
  /* 没权限改价：铅笔不出、编辑器不开，行上其余都不变——能看，只是不能动。 */
  const canEdit = Boolean(context.onSetManualPrice) && permissions.canAdjustTempPrice;
  const canOpenCatalog = permissions.canViewCatalog;
  const hasQuoteDraft = ["ready", "generating", "generated"].includes(context.stage);
  /* 默认只开一个：第一个有待定项的板块（要人动手的那个），都没有就开第一个。
     其余折着——段头上的「N 待定」已经把该看哪儿说了，全开等于没折。 */
  /* 板块 = 上层四类（动物 / 实验 / 检测 / 报告与交付），跟参数收集那四张卡一一对应；工作包退到行上做小标。 */
  const categories = summarizeByCategory(lines, manualPrices);
  /* 正在改的那一行所在的板块优先开——否则点亮的行藏在折起来的段里，等于没同步。 */
  const highlightCategoryId = context.highlightLineId
    ? categories.find((pkg) => pkg.lines.some((line) => line.id === context.highlightLineId))?.id
    : undefined;
  const defaultOpenId = highlightCategoryId ?? (categories.find((pkg) => pkg.unpriced > 0) ?? categories[0])?.id;
  const isOpen = (pkg: QuoteCategorySummary) => toggled[pkg.id] ?? pkg.id === defaultOpenId;

  const beginEdit = (line: QuoteLine) => {
    setEditingLineId(line.id);
    setDraftPrice("");
  };
  const invalidPrice = !!draftPrice.trim() && (!Number.isFinite(Number(draftPrice)) || Number(draftPrice) < 0);
  const confirmEdit = (line: QuoteLine) => {
    const price = Number(draftPrice);
    if (!draftPrice.trim() || !Number.isFinite(price) || price < 0) return;
    context.onSetManualPrice?.(line.id, price);
    setEditingLineId(null);
  };

  return (
    <div className="dmpkInspectorList dmpkQuoteSections">
      <PanelIntro
        title="费用明细"
        meta={`USD · 已计价 ${summary.pricedCount} / ${lines.length} 项${summary.unpricedCount ? ` · ${summary.unpricedCount} 项待定` : ""}`}
      />
      {categories.map((pkg) => {
        const open = isOpen(pkg);
        const showPackage = pkg.packages.length > 1;
        return (
          <section className={`dmpkSection${open ? " isOpen" : ""}`} key={pkg.id}>
            <button type="button" className="dmpkSectionHead" aria-expanded={open} onClick={() => setToggled((current) => ({ ...current, [pkg.id]: !open }))}>
              <ChevronDown size={14} aria-hidden="true" />
              <strong>{pkg.label}</strong>
              <span>
                <small>{pkg.lines.length} 项</small>
                {pkg.unpriced ? <i className="dmpkQuoteLineStatus is-pending-confirm">{pkg.unpriced} 待定</i> : null}
                <b>{pkg.unpriced === pkg.lines.length ? "—" : formatCny(pkg.subtotal)}</b>
              </span>
            </button>
            {open ? (
              <ul>
                {pkg.lines.map((line) => {
                  const manual = manualPrices[line.id];
                  const status = effectiveStatus(line, manual);
                  const unit = lineUnitPrice(line, manual);
                  const editing = editingLineId === line.id;
                  const hasQty = line.qty > 0;
                  const amount = lineAmount(line, manual);
                    const facts = [
                      line.scope,
                      line.analyte,
                      line.method,
                      hasQty ? `${line.qty.toLocaleString("zh-CN")} ${line.unit}` : null,
                      unit !== undefined ? `单价 ${formatCny(unit)}` : null,
                    ].filter(Boolean).join(" · ");
                  return (
                    <li key={line.id} className={`dmpkSectionRow is-${status}${manual ? " isManual" : ""}${editing ? " isEditing" : ""}${context.highlightLineId === line.id ? " isTarget" : ""}`}>
                      <div className="dmpkSectionRowMain">
                        <span className="dmpkSectionRowName">{line.service}{showPackage ? <em className="dmpkSectionRowPkg">{quotePackageLabels[line.package]}</em> : null}</span>
                        {status === "priced" ? (
                          <span className="dmpkSectionRowPrice">
                            <b>{amount === undefined ? "—" : formatCny(amount)}</b>
                            {canEdit && !editing ? (
                              <button type="button" className="dmpkPriceEdit" aria-label={`改「${line.service}」的单价`} title="改价（仅本次报价）" onClick={() => beginEdit(line)}><Edit3 size={12} aria-hidden="true" /></button>
                            ) : null}
                          </span>
                        ) : (
                          <span className="dmpkSectionRowPrice">
                            {line.dependsOn ? (
                              <button
                                type="button"
                                className={`dmpkRowFix is-${status}`}
                                title={`${quoteLineStatusLabels[status]}：${fieldLabelOf(context, line.dependsOn)}，点击补充`}
                                aria-label={`${quoteLineStatusLabels[status]}，补充${fieldLabelOf(context, line.dependsOn)}`}
                                onClick={() => context.onEditField(line.dependsOn!)}
                              ><CircleHelp size={13} aria-hidden="true" />补参数</button>
                            ) : status === "no-catalog" && canEdit && !editing ? (
                              <button
                                type="button"
                                className="dmpkRowFix is-no-catalog"
                                title="系统无价目，点击补充本单单价"
                                aria-label={`无价目，补充「${line.service}」的本单单价`}
                                onClick={() => beginEdit(line)}
                              ><CircleDollarSign size={13} aria-hidden="true" />补单价</button>
                            ) : (
                              <i className={`dmpkRowFix is-${status} isStatic`} title={status === "no-catalog" ? "系统无价目" : quoteLineStatusLabels[status]} aria-label={status === "no-catalog" ? "无价目" : quoteLineStatusLabels[status]}>
                                {quoteLineStatusLabels[status]}
                              </i>
                            )}
                          </span>
                        )}
                      </div>
                      {facts ? <small className="dmpkSectionRowFacts" title={line.formula || line.reason}>{facts}</small> : null}
                      {manual && !editing ? (
                        <small className="dmpkSectionRowManual">
                          临时价{line.catalogPrice !== undefined ? ` · 原 ${formatCny(line.catalogPrice)}` : " · 本单补价"}
                          {context.onClearManualPrice ? <button type="button" onClick={() => context.onClearManualPrice?.(line.id)}>恢复</button> : null}
                        </small>
                      ) : null}
                      {editing ? (
                        /* 告知原价 → 输入新价 → 确认。回车也算确认，Esc 取消；失焦不落。 */
                        <div className="dmpkPriceEditor">
                          <small>{line.catalogPrice !== undefined ? `原价 ${formatCny(line.catalogPrice)} / ${line.unit} · 价目 ${CATALOG_VERSION}` : "系统无价目 · 本单补价"}</small>
                          <span>
                            <input
                              type="number"
                              min={0}
                              step="0.01"
                              value={draftPrice}
                              autoFocus
                              aria-invalid={invalidPrice}
                              placeholder={`新价 USD / ${line.unit}`}
                              aria-label={`${line.service} 新单价`}
                              onChange={(event) => setDraftPrice(event.target.value)}
                              onKeyDown={(event) => {
                                if (!isComposingKey(event.nativeEvent) && event.key === "Enter") confirmEdit(line);
                                if (event.key === "Escape") setEditingLineId(null);
                              }}
                            />
                            <button type="button" className="isConfirm" disabled={!draftPrice.trim() || invalidPrice} onClick={() => confirmEdit(line)}>确认</button>
                            <button type="button" onClick={() => setEditingLineId(null)}>取消</button>
                          </span>
                          {invalidPrice ? <small role="alert">单价须为零或正数。</small> : null}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
        );
      })}
      {/* 底部一块：合计 → 本单规则 → 两扇门。第一版是三行散着的文字，用户说形式上要收——
          收成一张浅底的尾卡，三段用细线隔开，两扇门做成等宽的按钮而不是两个裸链接。 */}
      <footer className="dmpkSectionFooter">
        <div className="dmpkQuoteTotal">
          <span>{summary.unpricedCount ? "已计价小计" : "合计"}{summary.manualCount ? <em>含 {summary.manualCount} 项临时价 · 仅本次报价</em> : null}</span>
          <strong>{summary.pricedCount ? formatCny(summary.total) : "—"}</strong>
        </div>
        {/* 人工调整项（P0 第五层）：折扣、其他费用作用在合计上，不属于任何一行。
            跟改价同一套就地编辑；有调整时下面多一行「调整后」。 */}
        {context.onSetAdjustment && canEdit ? (
          <div className="dmpkSectionAdjust">
            <span className="dmpkSectionRulesLabel">人工调整项</span>
            {(["discount", "otherFees"] as const).map((kind) => {
              const value = adjustments[kind];
              const editing = editingAdjustment === kind;
              const label = kind === "discount" ? "折扣" : "其他费用";
              return (
                <span className={`dmpkSectionAdjustItem${value !== undefined ? " isSet" : ""}`} key={kind}>
                  {editing ? (
                    <span className="dmpkPriceEditor isInline">
                      <span>
                        <input
                          type="number"
                          min={0}
                          step={kind === "discount" ? "0.01" : "1"}
                          max={kind === "discount" ? 1 : undefined}
                          value={draftAdjustment}
                          autoFocus
                          placeholder={kind === "discount" ? "如 0.9" : "USD"}
                          aria-label={`本单${label}`}
                          onChange={(event) => setDraftAdjustment(event.target.value)}
                          onKeyDown={(event) => {
                            if (!isComposingKey(event.nativeEvent) && event.key === "Enter" && draftAdjustment.trim()) { context.onSetAdjustment?.(kind, Number(draftAdjustment)); setEditingAdjustment(null); }
                            if (event.key === "Escape") setEditingAdjustment(null);
                          }}
                        />
                        <button type="button" className="isConfirm" disabled={!draftAdjustment.trim() || !Number.isFinite(Number(draftAdjustment))} onClick={() => { context.onSetAdjustment?.(kind, Number(draftAdjustment)); setEditingAdjustment(null); }}>确认</button>
                        <button type="button" onClick={() => setEditingAdjustment(null)}>取消</button>
                      </span>
                    </span>
                  ) : (
                    <>
                      <em>{label}</em>
                      <b>{value === undefined ? "—" : kind === "discount" ? `${value} 折` : formatCny(value)}</b>
                      <button type="button" className="dmpkPriceEdit" aria-label={`改本单${label}`} onClick={() => { setEditingAdjustment(kind); setDraftAdjustment(value === undefined ? "" : String(value)); }}><Edit3 size={11} aria-hidden="true" /></button>
                      {value !== undefined ? <button type="button" className="dmpkSectionAdjustClear" onClick={() => context.onSetAdjustment?.(kind, null)}>去掉</button> : null}
                    </>
                  )}
                </span>
              );
            })}
            {hasAdjustments(adjustments) ? <span className="dmpkSectionAdjustTotal">调整后 <b>{formatCny(finalTotal)}</b></span> : null}
          </div>
        ) : hasAdjustments(adjustments) ? (
          <div className="dmpkSectionAdjust">
            <span className="dmpkSectionRulesLabel">人工调整项</span>
            {adjustments.discount !== undefined ? <span className="dmpkSectionAdjustItem isSet"><em>折扣</em><b>{adjustments.discount} 折</b></span> : null}
            {adjustments.otherFees !== undefined ? <span className="dmpkSectionAdjustItem isSet"><em>其他费用</em><b>{formatCny(adjustments.otherFees)}</b></span> : null}
            <span className="dmpkSectionAdjustTotal">调整后 <b>{formatCny(finalTotal)}</b></span>
          </div>
        ) : null}
        {/* 本单命中的规则：区域、模板与计价口径。原来在「报价规则」tab 里，那个 tab 撤了，
            这两条是它唯一不跟板块重复的东西。改仍然经对话确认。 */}
        <div className="dmpkSectionRules">
          <span className="dmpkSectionRulesLabel">本单规则</span>
          {matchedRules.map((rule) => (
            <span className="dmpkSectionRule" key={rule.id} title={rule.meta}>
              {rule.label}
              {hasQuoteDraft ? <button type="button" aria-label={`改「${rule.label}」`} onClick={() => context.onDraftMessage(rule.draft)}><Edit3 size={11} aria-hidden="true" /></button> : null}
            </span>
          ))}
        </div>
        {/* 两扇门：本单命中的价目（对话里回一张表，谁都能问）；完整价目表（后台，SD 才有，
            没权限的那扇门换成一行说明，位置不变）。 */}
        <div className="dmpkSectionDoors">
          {/* 落到输入框里，发不发人自己定——不替他发。真正回表的是对话那条路（一句话触发）。 */}
          <button type="button" className="dmpkSectionDoor" title="填入查询，发送后列出本单价目" onClick={() => context.onDraftMessage("列出本单命中的价目")}><MessageSquareText size={13} aria-hidden="true" />查询本单价目</button>
          {context.onOpenCatalog ? (
            canOpenCatalog
              ? <button type="button" className="dmpkSectionDoor" onClick={context.onOpenCatalog}><ArrowUpRight size={13} aria-hidden="true" />完整价目表</button>
              : <span className="dmpkSectionDoor isLocked" title="完整价目表只对 SD 开放；这里只标本单涉及的单价。"><Lock size={12} aria-hidden="true" />完整价目表 · 仅 SD</span>
          ) : null}
        </div>
      </footer>
    </div>
  );
}

/**
 * 报价明细：按工作包列行，小计，总额。
 *
 * 算不出的行也留在账上
 * ----------------------------------------------------------------------
 * 缺参数、待确认、无价目——三种「还算不出来」各带原因，摆在它本该在的位置。
 * 只列算得出的，总额看着像整单，其实少了一截，人不知道少的是哪几行。
 * 能带到那一格的（缺参数 / 待确认）点原因就去改；无价目的出口在「报价规则」。
 *
 * 临时调价就在行上
 * ----------------------------------------------------------------------
 * 「改单价」展开一个输入，回车落下。改过的行并排显示「SD 手动 USD X」和划掉的
 * 价目价——两边都在，人才知道自己改的是哪一档、改了多少。价目表本身一个字不动。
 */
/** 「按板块 / 按组」两颗小胶囊。 */
function QuoteCutSwitch({ cut, onChange }: { cut: "package" | "group"; onChange: (cut: "package" | "group") => void }) {
  return (
    <div className="dmpkQuoteCut" role="tablist" aria-label="明细切法">
      {(["package", "group"] as const).map((value) => (
        <button type="button" role="tab" key={value} aria-selected={cut === value} onClick={() => onChange(value)}>{value === "package" ? "按板块" : "按组"}</button>
      ))}
    </div>
  );
}

function QuoteLinesPanel({ context }: { context: DmpkInspectorContext }) {
  const lines = context.quoteLines ?? [];
  const manualPrices = context.manualPrices ?? {};
  const summary = summarizeLines(lines, manualPrices);
  const [editingLineId, setEditingLineId] = useState<string | null>(null);
  const [draftPrice, setDraftPrice] = useState("");
  /* 同一份账两种切法：按板块（右栏那样）/ 按组（P0 的输出口径：按组费用明细）。 */
  const [cut, setCut] = useState<"package" | "group">("package");
  /* null = 还没点过，开第一个；"" = 全收起 */
  const [openGroupId, setOpenGroupId] = useState<string | null>(null);
  const breakdown = useMemo(() => groupBreakdown(lines, manualPrices, context.groupLabels), [lines, manualPrices, context.groupLabels]);
  const canCutByGroup = breakdown.groups.length > 0;

  if (cut === "group" && canCutByGroup) {
    return (
      <div className="dmpkInspectorList dmpkQuoteLines">
        <PanelIntro
          title={`已计价 ${summary.pricedCount} 项 · ${formatCny(summary.total)}`}
          meta={`${breakdown.groups.length} 个组 · 各组小计 + 整单项 = 合计`}
        />
        <QuoteCutSwitch cut={cut} onChange={setCut} />
        {/* 七个组每组二十来行，全铺开是一堵墙：段头能折，默认只开第一个。 */}
        {breakdown.groups.map((group) => {
          const open = (openGroupId ?? breakdown.groups[0]?.id) === group.id;
          return (
            <section className="dmpkQuotePackage dmpkQuoteGroup" key={group.id}>
              <header className="dmpkQuoteGroupHead" role="button" tabIndex={0} aria-expanded={open}
                onClick={() => setOpenGroupId(open ? "" : group.id)}
                onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setOpenGroupId(open ? "" : group.id); } }}>
                <strong>{group.label}</strong>
                <span>{group.unpriced ? <em>{group.unpriced} 项未计价 · </em> : null}小计 {formatCny(group.subtotal)}</span>
                <ChevronDown size={13} className="dmpkQuoteGroupChevron" aria-hidden="true" />
              </header>
              {open ? (
                <ul>
                  {group.shares.map(({ line, qty, amount }) => (
                    <li key={line.id} className="dmpkQuoteGroupShare">
                      <span>{line.service}</span>
                      <small>{qty.toLocaleString("zh-CN")} {line.unit}</small>
                      {amount !== undefined ? <b>{formatCny(amount)}</b> : <i className={`dmpkQuoteLineStatus is-${effectiveStatus(line, manualPrices[line.id])}`}>{quoteLineStatusLabels[effectiveStatus(line, manualPrices[line.id])]}</i>}
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          );
        })}
        {breakdown.whole.shares.length ? (
          <section className="dmpkQuotePackage dmpkQuoteGroup">
            <header>
              <strong>整单项</strong>
              <span>{breakdown.whole.unpriced ? <em>{breakdown.whole.unpriced} 项未计价 · </em> : null}小计 {formatCny(breakdown.whole.subtotal)}</span>
            </header>
            {/* 方法开发、报告这类不拆到组；触发「少于 30 按 30」的样品检测也在这儿——那条规则按化合物计 */}
            <ul>
              {breakdown.whole.shares.map(({ line, qty, amount }) => (
                <li key={line.id} className="dmpkQuoteGroupShare">
                  <span>{line.service}</span>
                  <small>{qty.toLocaleString("zh-CN")} {line.unit}</small>
                  {amount !== undefined ? <b>{formatCny(amount)}</b> : <i className={`dmpkQuoteLineStatus is-${effectiveStatus(line, manualPrices[line.id])}`}>{quoteLineStatusLabels[effectiveStatus(line, manualPrices[line.id])]}</i>}
                </li>
              ))}
            </ul>
          </section>
        ) : null}
        <footer className="dmpkQuoteTotal">
          <span>已计价合计{summary.manualCount ? <em>含 {summary.manualCount} 项临时价</em> : null}</span>
          <strong>{formatCny(summary.total)}</strong>
        </footer>
      </div>
    );
  }

  const beginEdit = (line: QuoteLine) => {
    setEditingLineId(line.id);
    setDraftPrice(String(lineUnitPrice(line, manualPrices[line.id]) ?? ""));
  };
  const commitEdit = (line: QuoteLine) => {
    const price = Number(draftPrice);
    if (draftPrice.trim() && Number.isFinite(price) && price >= 0) context.onSetManualPrice?.(line.id, price);
    setEditingLineId(null);
  };

  return (
    <div className="dmpkInspectorList dmpkQuoteLines">
      <PanelIntro
        title={`已计价 ${summary.pricedCount} 项 · ${formatCny(summary.total)}`}
        meta={summary.unpricedCount ? `${summary.unpricedCount} 项未计价；总额不含这些行` : "全部行已计价"}
      />
      {canCutByGroup ? <QuoteCutSwitch cut={cut} onChange={setCut} /> : null}
      {/* 跟板块面板同一套四类；一类里混着几个工作包时，段头把它们列出来 */}
      {summarizeByCategory(lines, manualPrices).map((pkg) => (
        <section className="dmpkQuotePackage" key={pkg.id}>
          <header>
            <strong>{pkg.label}{pkg.packages.length > 1 ? <em className="dmpkQuotePackageTags">{pkg.packages.map((id) => quotePackageLabels[id]).join(" · ")}</em> : null}</strong>
            <span>{pkg.unpriced ? <em>{pkg.unpriced} 项未计价 · </em> : null}小计 {formatCny(pkg.subtotal)}</span>
          </header>
          <ul>
            {pkg.lines.map((line) => {
              const manual = manualPrices[line.id];
              const status = effectiveStatus(line, manual);
              const amount = lineAmount(line, manual);
              const unit = lineUnitPrice(line, manual);
              const editing = editingLineId === line.id;
              return (
                <li key={line.id} className={`dmpkQuoteLine is-${status}${manual ? " isManual" : ""}`}>
                  <div className="dmpkQuoteLineHead">
                    <div>
                      <strong>{line.service}</strong>
                      <small>{line.scope}{line.formula ? ` · ${line.formula}` : ""}</small>
                    </div>
                    {status === "priced" && amount !== undefined ? (
                      <b>{formatCny(amount)}</b>
                    ) : (
                      <i className={`dmpkQuoteLineStatus is-${status}`}>{quoteLineStatusLabels[status]}</i>
                    )}
                  </div>
                  {status === "priced" ? (
                    <div className="dmpkQuoteLineMath">
                      <span>{line.qty.toLocaleString("zh-CN")} {line.unit} × </span>
                      {editing ? (
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={draftPrice}
                          autoFocus
                          aria-label={`${line.service} 单价`}
                          onChange={(event) => setDraftPrice(event.target.value)}
                          onKeyDown={(event) => {
                            if (!isComposingKey(event.nativeEvent) && event.key === "Enter") commitEdit(line);
                            if (event.key === "Escape") setEditingLineId(null);
                          }}
                          onBlur={() => commitEdit(line)}
                        />
                      ) : (
                        <span className="dmpkQuoteLinePrice">
                          {manual ? <><b>{formatCny(manual.price)}</b><em>{manual.by} 临时价</em>{line.catalogPrice !== undefined ? <s>{formatCny(line.catalogPrice)}</s> : null}</> : <b>{formatCny(unit ?? 0)}</b>}
                          <span> / {line.unit}</span>
                        </span>
                      )}
                      {!editing && context.onSetManualPrice ? (
                        <span className="dmpkQuoteLineActions">
                          <button type="button" onClick={() => beginEdit(line)}><Edit3 size={12} aria-hidden="true" />改单价</button>
                          {manual && context.onClearManualPrice ? <button type="button" onClick={() => context.onClearManualPrice?.(line.id)}>恢复价目表价</button> : null}
                        </span>
                      ) : null}
                    </div>
                  ) : (
                    <div className="dmpkQuoteLineMath">
                      <span>{line.qty.toLocaleString("zh-CN")} {line.unit}</span>
                      {line.reason ? <small>{line.reason}</small> : null}
                      {line.dependsOn ? (
                        <button type="button" className="dmpkQuoteLineGo" onClick={() => context.onEditField(line.dependsOn!)}>去填这一项<ArrowRight size={11} aria-hidden="true" /></button>
                      ) : status === "no-catalog" && context.onSetManualPrice && !editing ? (
                        <button type="button" className="dmpkQuoteLineGo" onClick={() => { setEditingLineId(line.id); setDraftPrice(""); }}>本单补一个单价</button>
                      ) : null}
                      {editing ? (
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={draftPrice}
                          autoFocus
                          placeholder={`USD / ${line.unit}`}
                          aria-label={`${line.service} 单价`}
                          onChange={(event) => setDraftPrice(event.target.value)}
                          onKeyDown={(event) => {
                            if (!isComposingKey(event.nativeEvent) && event.key === "Enter") commitEdit(line);
                            if (event.key === "Escape") setEditingLineId(null);
                          }}
                          onBlur={() => commitEdit(line)}
                        />
                      ) : null}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <footer className="dmpkQuoteTotal">
        <span>已计价合计{summary.manualCount ? <em>含 {summary.manualCount} 项临时价</em> : null}</span>
        <strong>{formatCny(summary.total)}</strong>
      </footer>
      <button className="dmpkInspectorTextAction" type="button" onClick={context.onPreviewQuotation}>查看完整参数与金额校验</button>
    </div>
  );
}

function EvidencePanel({ onPreview }: { onPreview: () => void }) {
  return (
    <div className="dmpkInspectorList">
      <PanelIntro title="计价规则" meta="以已确认参数匹配当前发布版本" />
      <InspectorInfoRow icon={Calculator} title="动物实验" meta="种属、组数、数量与周期" />
      <InspectorInfoRow icon={Calculator} title="生物分析" meta="方法、样品与待测物数量" />
      <InspectorInfoRow icon={Calculator} title="计价口径" meta="规则 2.0 · USD · 明细与总价一致" />
      <button className="dmpkInspectorTextAction" type="button" onClick={onPreview}>查看完整参数与金额校验</button>
    </div>
  );
}

/**
 * 报价产物，按版本列。
 *
 * 为什么是一列历史，不是一个版本下拉
 * ----------------------------------------------------------------------
 * 下拉的默认状态只显示一个值，于是「这一单出过几版」这件事被藏在了点开之后。
 * 而返工场景里，「出过第二版」本身就是要给人看的信息——审批人退了，你改了，
 * 又出了一版，这条线索比任何一份文件都重要。
 *
 * 所以摊成一列，最新那版展开（多数时候要拿的就是它），旧版收成一行，
 * 点开才露出文件。旧版不删也不藏：报价被退过一次这件事，
 * 一个月后回来看还得能查到。
 */
function ArtifactsPanel({ context, onPreview }: { context: DmpkInspectorContext; onPreview: (kind: "word" | "excel") => void }) {
  const versions = context.quoteVersions.length
    ? context.quoteVersions
    : [{ id: "v1", label: "v1", at: "刚刚生成", origin: "首次生成" }];
  return (
    <div className="dmpkQuoteVersions">
      {[...versions].reverse().map((version, index) => (
        <QuoteVersionCard
          key={version.id}
          version={version}
          current={index === 0}
          total={versions.length}
          stale={index === 0 && Boolean(context.quoteStale)}
          onRegenerate={context.onRegenerate}
          onPreview={onPreview}
        />
      ))}
    </div>
  );
}

function QuoteVersionCard({ version, current, total, stale, onRegenerate, onPreview }: {
  version: { id: string; label: string; at: string; origin: string };
  current: boolean;
  total: number;
  /** 这一版按的参数 / 单价已经不是眼前这份了。 */
  stale?: boolean;
  onRegenerate?: () => void;
  onPreview: (kind: "word" | "excel") => void;
}) {
  /* 最新那版默认展开——多数时候要拿的就是它。旧版收起来但留在原地。 */
  const [open, setOpen] = useState(current);
  return (
    <section className={`dmpkQuoteVersion${current ? " isCurrent" : ""}${stale ? " isStale" : ""}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        <span className="dmpkQuoteVersionTag">{version.label}</span>
        <span className="dmpkQuoteVersionMeta">
          <strong>{version.origin}</strong>
          <small>{version.at}</small>
        </span>
        {stale ? <i className="dmpkQuoteVersionStale">待重出</i> : current && total > 1 ? <i className="dmpkQuoteVersionNow">当前</i> : null}
        <ChevronDown size={14} className="dmpkQuoteVersionChevron" aria-hidden="true" />
      </button>
      {open ? (
        <div className="dmpkQuoteVersionFiles">
          {/* 旧的两份文件照样能看——人要对比改前改后。但先说清楚它们是旧的。 */}
          {stale ? (
            <p className="dmpkQuoteVersionStaleNote">
              <span>参数或单价已改动，这两份文件按的还是旧的。</span>
              {onRegenerate ? <button type="button" onClick={onRegenerate}>重新生成 <ArrowRight size={12} aria-hidden="true" /></button> : null}
            </p>
          ) : null}
          <ArtifactRow icon={FileText} title="中文 Word 报价单" meta="USD · 规则 2.0" onPreview={() => onPreview("word")} />
          <ArtifactRow icon={FileSpreadsheet} title="Excel 报价明细" meta="实际量 · 计费量 · 系数" onPreview={() => onPreview("excel")} />
        </div>
      ) : null}
    </section>
  );
}

function PanelIntro({ title, meta }: { title: string; meta: string }) {
  return <div className="dmpkInspectorIntro"><strong>{title}</strong><span>{meta}</span></div>;
}

function InspectorInfoRow({ icon: Icon, title, meta }: { icon: typeof FileText; title: string; meta: string }) {
  return <div className="dmpkInspectorInfoRow"><Icon size={16} /><div><strong>{title}</strong><small>{meta}</small></div></div>;
}

function ArtifactRow({ icon: Icon, title, meta, onPreview }: { icon: typeof FileText; title: string; meta: string; onPreview: () => void }) {
  return (
    <div className="dmpkInspectorArtifact">
      <Icon size={17} />
      <div><strong>{title}</strong><small>{meta}</small></div>
      <button type="button" aria-label={`预览${title}`} onClick={onPreview}><Eye size={14} /></button>
    </div>
  );
}
