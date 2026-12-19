"use client";

import { isComposingKey } from "../../../lib/keyboard";
import { Bot, Check, GitBranch, Plus, Sparkles, X } from "lucide-react";
import { type RefObject, useEffect, useState } from "react";
import type { DetectionScenario } from "./catalog";

interface WorkflowNode {
  id: string;
  type: "start" | "condition" | "formula" | "fee_item" | "summary";
  label: string;
  description?: string;
  formula?: string;
}

const pkWorkflowNodes: WorkflowNode[] = [
  { id: "start", type: "start", label: "读取 PK 入参", description: "接收对话字段和上下文" },
  { id: "condition", type: "condition", label: "判断是否 PK", description: "按条件拆分满足，否则路径" },
  { id: "prepare", type: "formula", label: "准备 PK 计价数量", formula: "每化合物 max(实际样品数, 30)" },
  { id: "fixed_prices", type: "formula", label: "PK 固定价格表", formula: "执行规则运算或表达式" },
  { id: "animal_in_vivo", type: "fee_item", label: "动物费和体内费", formula: "动物单价 × 数量 × 折扣" },
  { id: "bioanalysis", type: "fee_item", label: "生物分析费", formula: "样品检测单价 × 计价数量" },
  { id: "report", type: "fee_item", label: "报告费", formula: "固定费用 ¥3,000" },
  { id: "other", type: "fee_item", label: "其他费用", formula: "执行规则运算或表达式" },
  { id: "standard", type: "summary", label: "标准价格汇总", formula: "动物费 + 生物分析费 + 报告费 + 其他费" },
  { id: "currency", type: "formula", label: "货币折扣处理", formula: "处理币种和汇率" },
  { id: "animal_use_fee", type: "fee_item", label: "动物使用费", formula: "生成单个报价费用项" },
  { id: "in_life_fee", type: "fee_item", label: "体内费", formula: "生成单个报价费用项" },
  { id: "method_dev_fee", type: "fee_item", label: "方法开发费", formula: "生成单个报价费用项" },
  { id: "sample_detect_fee", type: "fee_item", label: "样品检测费", formula: "生成单个报价费用项" },
  { id: "report_fee", type: "fee_item", label: "报告费项", formula: "生成单个报价费用项" },
  { id: "other_fee", type: "fee_item", label: "其他费项", formula: "生成单个报价费用项" },
  { id: "summary", type: "summary", label: "费用汇总", formula: "所有费用项求和" },
];

const baWorkflowNodes: WorkflowNode[] = [
  { id: "start", type: "start", label: "读取 BA Only 入参", description: "接收对话字段和上下文" },
  { id: "condition", type: "condition", label: "判断是否 BA Only", description: "检测类型 = BA Only" },
  { id: "prepare", type: "formula", label: "准备 BA 计价数量", formula: "每化合物 max(实际样品数, 30)" },
  { id: "fixed_prices", type: "formula", label: "BA 固定价格表", formula: "执行规则运算或表达式" },
  { id: "bioanalysis", type: "fee_item", label: "生物分析费", formula: "样品检测单价 × 计价数量" },
  { id: "report", type: "fee_item", label: "报告费", formula: "固定费用 ¥3,000" },
  { id: "other", type: "fee_item", label: "其他费用", formula: "执行规则运算或表达式" },
  { id: "standard", type: "summary", label: "标准价格汇总", formula: "生物分析费 + 报告费 + 其他费" },
  { id: "currency", type: "formula", label: "货币折扣处理", formula: "处理币种和汇率" },
  { id: "bioanalysis_fee", type: "fee_item", label: "生物分析费项", formula: "生成单个报价费用项" },
  { id: "report_fee", type: "fee_item", label: "报告费项", formula: "生成单个报价费用项" },
  { id: "other_fee", type: "fee_item", label: "其他费项", formula: "生成单个报价费用项" },
  { id: "summary", type: "summary", label: "费用汇总", formula: "所有费用项求和" },
];

const toxWorkflowNodes: WorkflowNode[] = [
  { id: "start", type: "start", label: "读取 TOX 入参", description: "接收对话字段和上下文" },
  { id: "condition", type: "condition", label: "判断是否 TOX", description: "检测类型 = TOX" },
  { id: "prepare", type: "formula", label: "准备 TOX 计价数量", formula: "动物数量 × 试验周期" },
  { id: "fixed_prices", type: "formula", label: "TOX 固定价格表", formula: "执行规则运算或表达式" },
  { id: "animal_in_vivo", type: "fee_item", label: "动物费和体内费", formula: "动物单价 × 数量" },
  { id: "bioanalysis", type: "fee_item", label: "生物分析费", formula: "样品检测单价 × 计价数量" },
  { id: "report", type: "fee_item", label: "报告费", formula: "固定费用 ¥3,000" },
  { id: "other", type: "fee_item", label: "其他费用", formula: "执行规则运算或表达式" },
  { id: "standard", type: "summary", label: "标准价格汇总", formula: "动物费 + 生物分析费 + 报告费 + 其他费" },
  { id: "currency", type: "formula", label: "货币折扣处理", formula: "处理币种和汇率" },
  { id: "animal_use_fee", type: "fee_item", label: "动物使用费", formula: "生成单个报价费用项" },
  { id: "in_life_fee", type: "fee_item", label: "体内费", formula: "生成单个报价费用项" },
  { id: "method_dev_fee", type: "fee_item", label: "方法开发费", formula: "生成单个报价费用项" },
  { id: "sample_detect_fee", type: "fee_item", label: "样品检测费", formula: "生成单个报价费用项" },
  { id: "report_fee", type: "fee_item", label: "报告费项", formula: "生成单个报价费用项" },
  { id: "other_fee", type: "fee_item", label: "其他费项", formula: "生成单个报价费用项" },
  { id: "summary", type: "summary", label: "费用汇总", formula: "所有费用项求和" },
];

const workflowMap: Record<DetectionScenario, WorkflowNode[]> = {
  pk: pkWorkflowNodes,
  "ba-only": baWorkflowNodes,
  tox: toxWorkflowNodes,
};

const nodeTypeLabels: Record<WorkflowNode["type"], { bg: string; color: string; border: string }> = {
  start: { bg: "var(--bioaz-surface-subtle)", color: "var(--bioaz-text-secondary)", border: "var(--bioaz-border)" },
  condition: { bg: "var(--bioaz-brand-soft)", color: "var(--bioaz-brand-primary)", border: "var(--bioaz-brand-border)" },
  formula: { bg: "var(--bioaz-surface-hover)", color: "var(--bioaz-text-primary)", border: "var(--bioaz-border)" },
  fee_item: { bg: "var(--bioaz-surface-subtle)", color: "var(--bioaz-text-secondary)", border: "var(--bioaz-border)" },
  summary: { bg: "var(--bioaz-brand-soft)", color: "var(--bioaz-brand-primary)", border: "var(--bioaz-brand-border)" },
};

export default function RuleConfig({ scenario, prompt, onPromptChange, editorRef }: {
  scenario: DetectionScenario;
  prompt: string;
  onPromptChange: (value: string) => void;
  editorRef: RefObject<HTMLTextAreaElement>;
}) {
  const [generated, setGenerated] = useState(false);
  const [showTrial, setShowTrial] = useState(false);
  const [activeNode, setActiveNode] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [published, setPublished] = useState(false);
  const nodes = workflowMap[scenario] ?? pkWorkflowNodes;

  // 助手补充请求和手动编辑都会让上次预览失效。
  useEffect(() => {
    setGenerated(false);
    setShowTrial(false);
    setSaved(false);
    setPublished(false);
  }, [prompt]);

  const markChanged = () => { setShowTrial(false); setSaved(false); setPublished(false); };

  return (
    <div className="ruleConfigLayout">
      <section className="ruleConfigLeft">
        <header className="ruleConfigHeader">
          <h2>工程师 Workflow</h2>
          <span className="ruleConfigBadge">保留</span>
        </header>
        <div className="workflowCanvas">
          {nodes.map((node, index) => (
            <div key={node.id} className="quotationWorkflowNodeWrapper">
              <button
                type="button"
                className={`quotationWorkflowNode ${activeNode === node.id ? "active" : ""}`}
                style={{
                  "--node-bg": nodeTypeLabels[node.type].bg,
                  "--node-color": nodeTypeLabels[node.type].color,
                  "--node-border": nodeTypeLabels[node.type].border,
                } as React.CSSProperties}
                onClick={() => setActiveNode(activeNode === node.id ? null : node.id)}
              >
                <span className="quotationWorkflowNodeType">{node.type}</span>
                <strong>{node.label}</strong>
                {node.description ? <small>{node.description}</small> : null}
              </button>
              {index < nodes.length - 1 ? <div className="quotationWorkflowConnector" /> : null}
            </div>
          ))}
        </div>
      </section>
      <section className="ruleConfigRight">
        <header className="ruleConfigHeader">
          <h2>自然语言规则</h2>
          <span className="ruleConfigBadge">AI</span>
        </header>
        <section className="quotationRulePrompt">
          <textarea
            ref={editorRef}
            value={prompt}
            onChange={(event) => onPromptChange(event.target.value)}
            aria-label="描述特殊报价规则"
            placeholder="例如：SD 大鼠超过 30 只时，动物使用费按 85 折计算"
          />
          <footer>
            <button className="primary" type="button" disabled={!prompt.trim()} onClick={() => { setGenerated(true); setShowTrial(false); }}>
              <Sparkles size={15} />整理为规则
            </button>
          </footer>
        </section>
        {generated ? (
          <div className="quotationRuleCard">
            <header className="quotationRuleDraftHeader">
              <span className="quotationAiTag"><Bot size={13} />{published ? "已发布" : saved ? "草稿已保存" : "规则草稿 · 尚未生效"}</span>
              <small>{published ? "用于后续新报价" : saved ? "可继续编辑" : "修改后请保存并验证"}</small>
            </header>
            <h2>SD 大鼠批量折扣</h2>
            <RuleSentence prefix="适用于" values={["PK 检测"]} onChange={markChanged} />
            <RuleSentence prefix="当" values={["动物种属", "等于", "SD 大鼠"]} onChange={markChanged} />
            <RuleSentence prefix="并且" values={["动物数量", "大于", "30", "只"]} onChange={markChanged} />
            <RuleSentence prefix="调整为" values={["动物使用费", "乘以", "85%"]} onChange={markChanged} />
            <footer>
              <span className="quotationRuleSaveHint">{published ? "规则已生效" : saved ? "草稿已保存，尚未生效" : showTrial ? "验证通过，尚未保存" : "修改尚未保存"}</span>
              <div>
                <button type="button" onClick={() => setSaved(true)}>保存草稿</button>
                <button type="button" onClick={() => setShowTrial(true)}>验证计算</button>
                <button className="primary" type="button" disabled={!showTrial} onClick={() => { setSaved(true); setPublished(true); }}>发布规则</button>
              </div>
            </footer>
          </div>
        ) : (
          <div className="quotationRuleEmpty"><Sparkles size={18} /><strong>描述一条例外计价方式</strong><span>AI 会整理成可编辑的规则草稿。</span></div>
        )}
        {showTrial ? (
          <aside className="quotationTrial">
            <h2>验证结果</h2>
            <small>验证参数：PK · SD 大鼠 · 36 只</small>
            <strong className="quotationTrialStatus"><Check size={14} />规则已触发</strong>
            <dl>
              <div><dt>标准动物费</dt><dd>¥4,320</dd></div>
              <div><dt>规则调整</dt><dd>− ¥648</dd></div>
              <div><dt>调整后动物费</dt><dd>¥3,672</dd></div>
            </dl>
          </aside>
        ) : null}
      </section>
      {activeNode ? (
        <aside className="workflowNodeEditor">
          <header>
            <h3>{nodes.find((n) => n.id === activeNode)?.label}</h3>
            <button type="button" onClick={() => setActiveNode(null)}><X size={14} /></button>
          </header>
          <div className="workflowNodeEditorBody">
            {nodes.find((n) => n.id === activeNode)?.formula ? (
              <label>
                公式
                <input defaultValue={nodes.find((n) => n.id === activeNode)?.formula} />
              </label>
            ) : null}
            {nodes.find((n) => n.id === activeNode)?.description ? (
              <label>
                描述
                <textarea rows={2} defaultValue={nodes.find((n) => n.id === activeNode)?.description} />
              </label>
            ) : null}
          </div>
        </aside>
      ) : null}
    </div>
  );
}

function RuleSentence({ prefix, values, onChange }: { prefix: string; values: string[]; onChange: () => void }) {
  return (
    <div className="quotationRuleSentence">
      <span>{prefix}</span>
      <div>{values.map((value, index) => <EditableRuleToken initialValue={value} onChange={onChange} key={`${value}-${index}`} />)}</div>
    </div>
  );
}

function EditableRuleToken({ initialValue, onChange }: { initialValue: string; onChange: () => void }) {
  const [value, setValue] = useState(initialValue);
  const [editing, setEditing] = useState(false);
  return editing ? (
    <input className="quotationRuleTokenInput" autoFocus value={value} onChange={(event) => { setValue(event.target.value); onChange(); }} onBlur={() => setEditing(false)} onKeyDown={(event) => { if (!isComposingKey(event.nativeEvent) && event.key === "Enter") setEditing(false); }} aria-label={`修改${initialValue}`} />
  ) : (
    <button type="button" title="点击修改" aria-label={`修改${value}`} onClick={() => setEditing(true)}>{value}<span className="quotationRuleTokenEdit">⌄</span></button>
  );
}
