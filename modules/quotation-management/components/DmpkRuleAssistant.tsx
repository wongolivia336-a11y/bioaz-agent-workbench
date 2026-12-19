"use client";

import { ArrowUp, ChevronDown, FileText, GitBranch, ListChecks, MessageSquareText } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Dialog, SegmentedControl } from "../../../components/ui";
import { useEscapeLayer } from "../../../components/ui/useModalDismiss";
import { MessageAttachments, WorkbenchComposer } from "../../../components/workbench-shell/WorkbenchComposer";
import type { ComposerAttachment } from "../../../lib/workbench/composerAttachments";
import type { DmpkTab } from "../QuotationManagement";
import { scenarioLabels, type DetectionScenario } from "../dmpk/catalog";

interface Props {
  scenario: DetectionScenario;
  activeTab: DmpkTab;
  ruleDraft: string;
  onTabChange: (tab: DmpkTab) => void;
  onRuleDraft: (draft: string) => void;
}

const destinations: Array<{ id: DmpkTab; label: string; pattern: RegExp }> = [
  { id: "prices", label: "标准价格", pattern: /标准价格|单价|价目表/ },
  { id: "rules", label: "计价规则", pattern: /规则|计价|收费|折扣/ },
  { id: "parameters", label: "报价字段", pattern: /字段|参数/ },
  { id: "templates", label: "报价模板", pattern: /模板|版式|排版/ },
];

const shortcuts = [
  { tab: "rules", icon: GitBranch, label: "改规则", prompt: "调整现有报价单中的计价规则说明" },
  { tab: "parameters", icon: ListChecks, label: "改字段", prompt: "调整报价单中的字段显示名称" },
  { tab: "templates", icon: FileText, label: "改模板", prompt: "调整报价单模板里的费用明细顺序" },
] as const;

type Request = { text: string; attachments: ComposerAttachment[] };

export default function DmpkRuleAssistant({ scenario, activeTab, ruleDraft, onTabChange, onRuleDraft }: Props) {
  const [mode, setMode] = useState<"closed" | "inline" | "dialog">("closed");
  const [text, setText] = useState("");
  const [attachments, setAttachments] = useState<ComposerAttachment[]>([]);
  const [requests, setRequests] = useState<Request[]>([]);
  const [target, setTarget] = useState<DmpkTab | null>(null);
  const [thinking, setThinking] = useState(false);
  const launcher = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const current = requests[requests.length - 1];
  const label = destinations.find((item) => item.id === target)?.label;

  const hasInput = Boolean(text.trim() || attachments.length);
  const append = Boolean(ruleDraft.trim() && ruleDraft.trim() !== current?.text);
  const minimize = () => {
    setMode("closed");
    requestAnimationFrame(() => launcher.current?.focus({ preventScroll: true }));
  };
  useEscapeLayer(mode === "inline", minimize);
  useEffect(() => {
    if (mode !== "closed") input.current?.focus();
  }, [mode]);
  useEffect(() => {
    if (!thinking) return;
    const timer = window.setTimeout(() => setThinking(false), 450);
    return () => window.clearTimeout(timer);
  }, [thinking]);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [requests, thinking, mode]);

  function submit(value: string, shortcut?: DmpkTab) {
    const trimmed = value.trim();
    if (!trimmed || thinking) return;
    // 脱敏演示只推荐目标页。多个匹配或不确定时，请操作者选择。
    const matches = destinations.filter(({ pattern }) => pattern.test(trimmed));
    setTarget(shortcut ?? (matches.length === 1 ? matches[0].id : null));
    setRequests((items) => [...items, { text: trimmed, attachments }]);
    setText("");
    setAttachments([]);
    setThinking(true);
    setMode("dialog");
  }

  function confirm() {
    if (!target || !current || thinking || hasInput) return;
    if (target === "rules") onRuleDraft(current.text);
    else onTabChange(target);
    setTarget(null);
    setRequests([]);
    setMode("closed");
  }

  function revise() {
    // 保留已有草稿，复用原来的附件，避免重新添加。
    if (!hasInput) {
      setText(current.text);
      setAttachments(current.attachments);
      setRequests((items) => items.slice(0, -1));
      setTarget(null);
    }
    input.current?.focus();
  }

  const composer = (
    <WorkbenchComposer
      as="form"
      className="quotationAssistantComposer"
      menu={mode === "dialog"}
      attachments={attachments}
      onAttachmentsChange={setAttachments}
      activeCoworkerId="dmpk-quotation-coworker"
      globalDrop={mode !== "closed"}
      onSubmit={(event) => { event.preventDefault(); submit(text); }}
    >
      <input
        ref={input} value={text} onChange={(event) => setText(event.target.value)}
        placeholder="描述要修改的价格、规则、字段或模板…" aria-label="给 DMPK 报价同事发消息"
      />
      <button className="sendIconButton" type="submit" aria-label="发送" disabled={!text.trim() || thinking}>
        <ArrowUp size={17} />
      </button>
    </WorkbenchComposer>
  );

  return (
    <>
      <div className="quotationRuleAssistant" data-expanded={mode === "inline"}>
        {mode === "inline" ? (
          <div className="quotationInlineAssistant">
            <div className="quotationAssistantShortcuts">
              {shortcuts.map(({ icon: Icon, tab, label, prompt }) => (
                <button type="button" key={tab} onClick={() => submit(prompt, tab)} disabled={hasInput}>
                  <Icon size={14} />{label}
                </button>
              ))}
              <button type="button" onClick={minimize} aria-label="收起报价助手"><ChevronDown size={16} />收起</button>
            </div>
            {composer}
          </div>
        ) : (
          <button
            type="button" className="ambientAssistantEntry" ref={launcher}
            aria-label="展开 DMPK 报价同事" aria-expanded={mode === "dialog"}
            onClick={() => setMode(current ? "dialog" : "inline")}
          >
            <MessageSquareText size={16} />
            {current ? "继续上次对话" : text || attachments.length ? "继续编辑草稿" : "问 DMPK 报价同事"}
          </button>
        )}
      </div>
      {mode === "dialog" && (
        <Dialog title="DMPK 报价同事" className="quotationAssistantWorkspace" onClose={minimize}>
          <div className="quotationAssistantChatBody" ref={scrollRef}>
            {requests.map((message, i) => (
              <div key={i} className="quotationAssistantRequest">
                <p>{message.text}</p>
                <MessageAttachments items={message.attachments} />
              </div>
            ))}
            {thinking ? <p role="status">正在整理修改请求…</p> : current ? (
              <div className="quotationChangeProposal" aria-live="polite">
                <h3>{target ? "请确认要打开的编辑区" : "你想在哪个编辑区处理这项请求？"}</h3>
                <SegmentedControl label="目标编辑区" items={destinations} value={target ?? ""} onChange={(id) => { if (id) setTarget(id); }} />
                <p>
                  {target === "rules" ? `将请求${append ? "追加到" : "带到"}「${scenarioLabels[scenario]}」的规则草稿，确认前不会发布。`
                    : target ? `将${target === activeTab ? "返回" : "打开"}「${label}」。请在页面中核对并手动修改，当前配置保持不变。`
                    : "选择一项后再继续。当前配置保持不变。"}
                </p>
                {hasInput && <p role="status">请先发送补充内容，或清空输入框和附件后继续。</p>}
                <footer>
                  <button type="button" onClick={revise} disabled={hasInput}>编辑请求</button>
                  <button type="button" className="primary" onClick={confirm} disabled={!target || hasInput}>
                    {target === "rules" && append ? "追加到现有草稿" : target ? `进入${label}` : "选择后继续"}
                  </button>
                </footer>
              </div>
            ) : <p role="status">请在下方补充修改要求，再发送确认。</p>}
          </div>
          {composer}
        </Dialog>
      )}
    </>
  );
}
