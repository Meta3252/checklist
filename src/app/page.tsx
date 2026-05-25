"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import checklistData from "@/data/auditChecklist.json";
import fsscChecklistData from "@/data/fsscChecklist.json";

type ChecklistItem = {
  id: number;
  category: string;
  clauseGroup: string;
  clause: string;
  titleTh: string;
  titleEn: string;
  requirement: string;
  questionTh: string;
  questionEn: string;
  note: string;
};

type Decision = "" | "OK" | "Observation" | "Non-Conformity";
type FilledDecision = Exclude<Decision, "">;
type Risk = "" | "Low" | "Medium" | "High";

type AuditRecord = {
  decision: Decision;
  evidence: string;
  finding: string;
  ncStatement: string;
  correctiveAction: string;
  risk: Risk;
  owner: string;
  dueDate: string;
  closureStatus: string;
  auditor: string;
  auditDate: string;
  remark: string;
};

type AuditSystemKey = "iso14001" | "fssc22000";

type AuditSystem = {
  key: AuditSystemKey;
  name: string;
  eyebrow: string;
  description: string;
  storageKey: string;
  exportFileName: string;
  items: ChecklistItem[];
};

const systems: Record<AuditSystemKey, AuditSystem> = {
  iso14001: {
    key: "iso14001",
    name: "ISO 14001:2026",
    eyebrow: "ISO 14001:2026 Environmental Management System",
    description:
      "ระบบบันทึกผลตรวจประเมิน ISO 14001:2026 แบบสองภาษา พร้อมติดตามสถานะ หลักฐาน ผู้รับผิดชอบ และส่งออกผลการตรวจ",
    storageKey: "iso-14001-2026-audit-records",
    exportFileName: "iso-14001-2026-audit-results.csv",
    items: checklistData as ChecklistItem[],
  },
  fssc22000: {
    key: "fssc22000",
    name: "FSSC 22000 V7",
    eyebrow: "FSSC 22000 V7 / ISO 22000 / ISO 22002 Food Safety System",
    description:
      "ระบบบันทึกผลตรวจประเมิน FSSC 22000 Version 7, ISO 22000 และ ISO/TS 22002 แบบสองภาษา พร้อม expected evidence และสถานะการปิดประเด็น",
    storageKey: "fssc-22000-v7-audit-records",
    exportFileName: "fssc-22000-v7-audit-results.csv",
    items: fsscChecklistData as ChecklistItem[],
  },
};

const systemOptions = Object.values(systems);
const emptyRecord: AuditRecord = {
  decision: "",
  evidence: "",
  finding: "",
  ncStatement: "",
  correctiveAction: "",
  risk: "",
  owner: "",
  dueDate: "",
  closureStatus: "",
  auditor: "",
  auditDate: "",
  remark: "",
};

const decisions: FilledDecision[] = ["OK", "Observation", "Non-Conformity"];
const risks: Risk[] = ["Low", "Medium", "High"];
const closureStatuses = ["Open", "In Progress", "Closed"];

const decisionMeta: Record<FilledDecision, { label: string; className: string }> = {
  OK: { label: "OK", className: "ok" },
  Observation: { label: "Observation", className: "observation" },
  "Non-Conformity": { label: "Non-Conformity", className: "nc" },
};

function csvEscape(value: string | number) {
  return `"${String(value ?? "").replaceAll('"', '""')}"`;
}

const emptyRecordsSnapshot = "{}";
const recordsChangedEvent = "audit-records-changed";

function subscribeToRecords(listener: () => void) {
  window.addEventListener("storage", listener);
  window.addEventListener(recordsChangedEvent, listener);

  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener(recordsChangedEvent, listener);
  };
}

function getRecordsSnapshot(storageKey: string) {
  return window.localStorage.getItem(storageKey) ?? emptyRecordsSnapshot;
}

function parseRecords(recordsJson: string): Record<number, AuditRecord> {
  if (!recordsJson) return {};

  try {
    return JSON.parse(recordsJson);
  } catch {
    return {};
  }
}

export default function Home() {
  const [activeSystemKey, setActiveSystemKey] =
    useState<AuditSystemKey>("iso14001");
  const activeSystem = systems[activeSystemKey];
  const items = activeSystem.items;
  const recordsJson = useSyncExternalStore(
    subscribeToRecords,
    () => getRecordsSnapshot(activeSystem.storageKey),
    () => emptyRecordsSnapshot,
  );
  const records = useMemo(
    () => parseRecords(recordsJson),
    [recordsJson],
  );
  const [query, setQuery] = useState("");
  const [clauseGroup, setClauseGroup] = useState("all");
  const [category, setCategory] = useState("all");
  const [decision, setDecision] = useState<Decision | "all">("all");
  const [activeId, setActiveId] = useState(activeSystem.items[0]?.id ?? 1);

  const selectSystem = (systemKey: AuditSystemKey) => {
    const nextSystem = systems[systemKey];
    setActiveSystemKey(systemKey);
    setActiveId(nextSystem.items[0]?.id ?? 1);
    setQuery("");
    setClauseGroup("all");
    setCategory("all");
    setDecision("all");
  };

  const groups = useMemo(
    () => Array.from(new Set(items.map((item) => item.clauseGroup))),
    [items],
  );
  const categories = useMemo(
    () => Array.from(new Set(items.map((item) => item.category))),
    [items],
  );

  const summary = useMemo(() => {
    const counts = { done: 0, ok: 0, observation: 0, nc: 0 };
    for (const item of items) {
      const itemDecision = records[item.id]?.decision;
      if (itemDecision) counts.done += 1;
      if (itemDecision === "OK") counts.ok += 1;
      if (itemDecision === "Observation") counts.observation += 1;
      if (itemDecision === "Non-Conformity") counts.nc += 1;
    }
    return counts;
  }, [items, records]);

  const filteredItems = useMemo(() => {
    const text = query.trim().toLowerCase();
    return items.filter((item) => {
      const record = { ...emptyRecord, ...(records[item.id] ?? {}) };
      const haystack = [
        item.clause,
        item.category,
        item.titleTh,
        item.titleEn,
        item.questionTh,
        item.questionEn,
        item.requirement,
        item.note,
      ]
        .join(" ")
        .toLowerCase();

      return (
        (!text || haystack.includes(text)) &&
        (clauseGroup === "all" || item.clauseGroup === clauseGroup) &&
        (category === "all" || item.category === category) &&
        (decision === "all" || record.decision === decision)
      );
    });
  }, [category, clauseGroup, decision, items, query, records]);

  const activeItem =
    filteredItems.find((item) => item.id === activeId) ??
    filteredItems[0] ??
    items[0];
  const activeRecord = { ...emptyRecord, ...(records[activeItem.id] ?? {}) };
  const progress = Math.round((summary.done / items.length) * 100);

  const updateRecord = (id: number, patch: Partial<AuditRecord>) => {
    const next = {
      ...records,
      [id]: { ...(records[id] ?? emptyRecord), ...patch },
    };
    window.localStorage.setItem(activeSystem.storageKey, JSON.stringify(next));
    window.dispatchEvent(new Event(recordsChangedEvent));
  };

  const selectNextOpenItem = () => {
    const next = items.find((item) => !records[item.id]?.decision);
    if (next) {
      setActiveId(next.id);
      setClauseGroup("all");
      setCategory("all");
      setDecision("all");
    }
  };

  const exportCsv = () => {
    const header = [
      "No",
      "Category",
      "Clause",
      "Title TH",
      "Title EN",
      "Question TH",
      "Question EN",
      "Decision",
      "Evidence",
      "Finding",
      "NC Statement",
      "Corrective Action",
      "Risk",
      "Owner",
      "Due Date",
      "Closure Status",
      "Auditor",
      "Audit Date",
      "Remark",
    ];
    const lines = items.map((item) => {
      const record = { ...emptyRecord, ...(records[item.id] ?? {}) };
      return [
        item.id,
        item.category,
        item.clause,
        item.titleTh,
        item.titleEn,
        item.questionTh,
        item.questionEn,
        record.decision,
        record.evidence,
        record.finding,
        record.ncStatement,
        record.correctiveAction,
        record.risk,
        record.owner,
        record.dueDate,
        record.closureStatus,
        record.auditor,
        record.auditDate,
        record.remark,
      ]
        .map(csvEscape)
        .join(",");
    });
    const blob = new Blob([[header.map(csvEscape).join(","), ...lines].join("\n")], {
      type: "text/csv;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = activeSystem.exportFileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">{activeSystem.eyebrow}</p>
          <h1>Audit Checklist Bilingual</h1>
          <p className="subhead">
            {activeSystem.description} รวม {items.length} รายการ
          </p>
          <div className="system-switcher" aria-label="เลือกระบบมาตรฐาน">
            {systemOptions.map((system) => (
              <button
                key={system.key}
                className={system.key === activeSystemKey ? "active" : ""}
                onClick={() => selectSystem(system.key)}
                type="button"
              >
                {system.name}
              </button>
            ))}
          </div>
        </div>
        <div className="topbar-actions">
          <button className="ghost-button" onClick={selectNextOpenItem}>
            ข้อที่ยังไม่ตรวจ
          </button>
          <button className="ghost-button" onClick={() => window.print()}>
            พิมพ์
          </button>
          <button className="primary-button" onClick={exportCsv}>
            ส่งออก CSV
          </button>
        </div>
      </header>

      <section className="overview">
        <div className="progress-panel">
          <div className="progress-head">
            <span>ความคืบหน้าการตรวจ</span>
            <strong>{progress}%</strong>
          </div>
          <div className="progress-track">
            <div style={{ width: `${progress}%` }} />
          </div>
          <p>
            ตรวจแล้ว {summary.done} จาก {items.length} รายการ
          </p>
        </div>
        <Metric label="ทั้งหมด" value={items.length} />
        <Metric label="OK" value={summary.ok} tone="ok" />
        <Metric label="Observation" value={summary.observation} tone="warn" />
        <Metric label="Non-Conformity" value={summary.nc} tone="danger" />
      </section>

      <section className="workspace">
        <aside className="sidebar">
          <div className="filter-panel">
            <input
              className="field search-field"
              placeholder="ค้นหา clause, คำถาม, requirement"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <div className="filter-grid">
              <select
                className="field"
                value={category}
                onChange={(event) => setCategory(event.target.value)}
              >
                <option value="all">ทุกประเภท</option>
                {categories.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <select
                className="field"
                value={clauseGroup}
                onChange={(event) => setClauseGroup(event.target.value)}
              >
                <option value="all">ทุกหมวด</option>
                {groups.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
              <select
                className="field"
                value={decision}
                onChange={(event) =>
                  setDecision(event.target.value as Decision | "all")
                }
              >
                <option value="all">ทุกผล</option>
                {decisions.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </div>
            <p className="filter-count">แสดง {filteredItems.length} รายการ</p>
          </div>

          <div className="item-list">
            {filteredItems.map((item) => {
              const record = { ...emptyRecord, ...(records[item.id] ?? {}) };
              const status = record.decision
                ? decisionMeta[record.decision]
                : undefined;
              return (
                <button
                  key={item.id}
                  className={`list-row ${item.id === activeItem.id ? "active" : ""}`}
                  onClick={() => setActiveId(item.id)}
                >
                  <span className="row-meta">
                    <span>#{item.id}</span>
                    <span>Clause {item.clause}</span>
                  </span>
                  <span className="row-title">{item.titleTh}</span>
                  <span
                    className={`status-badge ${status?.className ?? "pending"}`}
                  >
                    {status?.label ?? "Pending"}
                  </span>
                </button>
              );
            })}
          </div>
        </aside>

        <article className="detail">
          <section className="detail-header">
            <div>
              <div className="breadcrumbs">
                <span>{activeItem.category}</span>
                <span>Clause {activeItem.clause}</span>
                <span>Item #{activeItem.id}</span>
              </div>
              <h2>{activeItem.titleTh}</h2>
              <p>{activeItem.titleEn}</p>
            </div>
            <span
              className={`status-badge large ${
                activeRecord.decision
                  ? decisionMeta[activeRecord.decision].className
                  : "pending"
              }`}
            >
              {activeRecord.decision || "Pending"}
            </span>
          </section>

          <section className="detail-grid">
            <div className="reading-pane">
              <InfoPanel
                title={
                  activeSystemKey === "fssc22000"
                    ? "หลักฐานที่ควรตรวจ / Expected evidence"
                    : "สาระสำคัญจากข้อกำหนด"
                }
              >
                {activeItem.requirement}
              </InfoPanel>
              <InfoPanel title="คำถามตรวจประเมิน">
                <p className="question-th">{activeItem.questionTh}</p>
                <p className="question-en">{activeItem.questionEn}</p>
              </InfoPanel>
              <InfoPanel title="หมายเหตุ">{activeItem.note}</InfoPanel>
            </div>

            <form className="audit-form" onSubmit={(event) => event.preventDefault()}>
              <div className="form-section-title">
                <span>บันทึกผลการตรวจ</span>
                <button
                  type="button"
                  onClick={() => updateRecord(activeItem.id, emptyRecord)}
                >
                  ล้างรายการนี้
                </button>
              </div>

              <FieldLabel label="การตัดสินใจ">
                <div className="decision-grid">
                  {decisions.map((item) => (
                    <button
                      key={item}
                      className={`decision-button ${
                        activeRecord.decision === item
                          ? decisionMeta[item].className
                          : ""
                      }`}
                      onClick={() => updateRecord(activeItem.id, { decision: item })}
                      type="button"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </FieldLabel>

              <FieldLabel label="หลักฐานที่ตรวจพบ">
                <textarea
                  className="field textarea"
                  value={activeRecord.evidence}
                  onChange={(event) =>
                    updateRecord(activeItem.id, { evidence: event.target.value })
                  }
                />
              </FieldLabel>
              <FieldLabel label="สิ่งที่พบ / รายละเอียด">
                <textarea
                  className="field textarea"
                  value={activeRecord.finding}
                  onChange={(event) =>
                    updateRecord(activeItem.id, { finding: event.target.value })
                  }
                />
              </FieldLabel>
              <FieldLabel label="ข้อความความไม่สอดคล้อง / NC statement">
                <textarea
                  className="field textarea"
                  value={activeRecord.ncStatement}
                  onChange={(event) =>
                    updateRecord(activeItem.id, {
                      ncStatement: event.target.value,
                    })
                  }
                />
              </FieldLabel>
              <FieldLabel label="การแก้ไขและปฏิบัติการแก้ไข / Corrective action">
                <textarea
                  className="field textarea"
                  value={activeRecord.correctiveAction}
                  onChange={(event) =>
                    updateRecord(activeItem.id, {
                      correctiveAction: event.target.value,
                    })
                  }
                />
              </FieldLabel>

              <div className="form-grid">
                <FieldLabel label="ระดับความเสี่ยง">
                  <select
                    className="field"
                    value={activeRecord.risk}
                    onChange={(event) =>
                      updateRecord(activeItem.id, { risk: event.target.value as Risk })
                    }
                  >
                    <option value="">ไม่ระบุ</option>
                    {risks.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </FieldLabel>
                <FieldLabel label="ผู้รับผิดชอบ">
                  <input
                    className="field"
                    value={activeRecord.owner}
                    onChange={(event) =>
                      updateRecord(activeItem.id, { owner: event.target.value })
                    }
                  />
                </FieldLabel>
                <FieldLabel label="กำหนดแล้วเสร็จ">
                  <input
                    className="field"
                    type="date"
                    value={activeRecord.dueDate}
                    onChange={(event) =>
                      updateRecord(activeItem.id, { dueDate: event.target.value })
                    }
                  />
                </FieldLabel>
                <FieldLabel label="สถานะปิดประเด็น">
                  <select
                    className="field"
                    value={activeRecord.closureStatus}
                    onChange={(event) =>
                      updateRecord(activeItem.id, {
                        closureStatus: event.target.value,
                      })
                    }
                  >
                    <option value="">ไม่ระบุ</option>
                    {closureStatuses.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </FieldLabel>
                <FieldLabel label="วันที่ตรวจ">
                  <input
                    className="field"
                    type="date"
                    value={activeRecord.auditDate}
                    onChange={(event) =>
                      updateRecord(activeItem.id, { auditDate: event.target.value })
                    }
                  />
                </FieldLabel>
                <FieldLabel label="ผู้ตรวจประเมิน">
                  <input
                    className="field"
                    value={activeRecord.auditor}
                    onChange={(event) =>
                      updateRecord(activeItem.id, { auditor: event.target.value })
                    }
                  />
                </FieldLabel>
                <FieldLabel label="หมายเหตุ">
                  <input
                    className="field"
                    value={activeRecord.remark}
                    onChange={(event) =>
                      updateRecord(activeItem.id, { remark: event.target.value })
                    }
                  />
                </FieldLabel>
              </div>
            </form>
          </section>
        </article>
      </section>
    </main>
  );
}

function Metric({
  label,
  value,
  tone = "base",
}: {
  label: string;
  value: number;
  tone?: "base" | "ok" | "warn" | "danger";
}) {
  return (
    <div className={`metric ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function FieldLabel({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field-label">
      <span>{label}</span>
      {children}
    </label>
  );
}

function InfoPanel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="info-panel">
      <h3>{title}</h3>
      <div>{children}</div>
    </div>
  );
}
