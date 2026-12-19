"use client";

import { ArrowLeftRight, Check, ChevronRight, FileSpreadsheet, FileText, FolderOpen, Plus, X } from "lucide-react";
import { Button } from "../../components/ui";
import { classifyFile, formatSize } from "./legacy-workflow";
import type { UploadedFile } from "./legacy-types";

const sections = [
  { kind: "protocol", name: "研究方案", format: "单份 DOCX", icon: FileText },
  { kind: "data", name: "原始数据", format: "一份或多份 XLSX", icon: FileSpreadsheet },
] as const;

export function mergeReportFiles(current: UploadedFile[], selected: File[]) {
  const files = current.slice();
  const notices = new Set<string>();
  let added = 0;
  for (const file of selected) {
    const kind = classifyFile(file);
    if (kind === "other") {
      notices.add("已跳过不支持的格式，仅接受 DOCX 和 XLSX 文件。");
      continue;
    }
    // 这里只读取本地文件属性。同一批或分次选择同一文件都不重复计数。
    const id = JSON.stringify([file.name, file.size]);
    if (files.some((item) => item.id === id)) {
      notices.add("已跳过同名且大小相同的文件。如需替换，请先移除原文件。");
      continue;
    }
    const previous = files.findIndex((item) => kind === "protocol"
      ? item.kind === "protocol"
      : item.name === file.name);
    const next = { id, name: file.name, size: formatSize(file.size), kind };
    if (previous !== -1) {
      // 方案只有一份。同名的不同数据表保留给用户自行核对。
      if (kind === "protocol") {
        notices.add("已替换原方案，保留最后选择的一份。");
        files.splice(previous, 1, next);
      } else {
        notices.add("已添加同名数据文件，请核对版本。");
        files.push(next);
      }
    } else {
      files.push(next);
    }
    added++;
  }
  return { files, added, notice: Array.from(notices).join(" ") };
}

export const demoFiles: UploadedFile[] = [
  { id: "sample-document", name: "示例项目_研究方案.docx", size: "演示", kind: "protocol" },
  { id: "sample-data", name: "示例项目_数据表.xlsx", size: "演示", kind: "data" },
];

export function ReportMaterials({ files, notice, onPick, onRemove, onDemo, onStart }: {
  files: UploadedFile[];
  notice: string;
  onPick: (accept?: string) => void;
  onRemove: (id: string) => void;
  onDemo: () => void;
  onStart: () => void;
}) {
  const missing = sections.filter(({ kind }) => !files.some((file) => file.kind === kind));
  return (
    <section className="reportMaterials" aria-labelledby="report-materials-heading">
      <header>
        <h2 id="report-materials-heading">报告材料</h2>
        {!files.length ? <button type="button" onClick={onDemo}>使用演示材料<ChevronRight size={14} /></button> : null}
      </header>
      <div className="reportFileList">
        {sections.map(({ name, format, kind, icon: Icon }) => {
          const items = files.filter((file) => file.kind === kind);
          const action = !items.length ? "选择" : kind === "data" ? "追加" : "替换";
          return (
            <div className="reportFileGroup" key={kind}>
              <div className="reportFileHead">
                <Icon size={18} aria-hidden />
                <strong>{name}</strong>
                <span>{format}</span>
                <button type="button" onClick={() => onPick(kind === "data" ? ".xlsx" : ".docx")} aria-label={action + name}>
                  {action === "替换" ? <ArrowLeftRight size={14} /> : items.length ? <Plus size={14} /> : <FolderOpen size={14} />}{action}
                </button>
              </div>
              {items.map((file) => (
                <div key={file.id} className="reportFileItem">
                  <Check size={14} aria-hidden />
                  <span title={file.name}>{file.name}</span>
                  <small>{file.size}</small>
                  <button type="button" onClick={() => onRemove(file.id)} aria-label={"移除 " + file.name} title="移除文件"><X size={15} /></button>
                </div>
              ))}
            </div>
          );
        })}
      </div>
      <div className="reportFileFooter">
        <span role="status">{missing.length === 2 ? "可直接拖入两类文件" : missing.length ? "还需添加" + missing[0].name : "材料已齐，已选 " + files.length + " 份文件"}</span>
        <Button className="validationStartButton" variant="primary" disabled={missing.length > 0} onClick={onStart}>开始校验</Button>
      </div>
      {notice ? <p role="alert">{notice}</p> : null}
      <small>演示模式 · 仅在本地显示文件信息，后续步骤使用内置样例。</small>
    </section>
  );
}
