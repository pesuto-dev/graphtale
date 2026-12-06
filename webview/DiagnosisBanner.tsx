import type { ReactElement } from "react";
import type { ProcedureDiagnosis } from "@shared/protocol";
import { diagnosisFindings, diagnosisLead } from "./diagnosisStrip";
import { useDiagnosisDisclosure, type DiagnosisDisclosure } from "./useDiagnosisDisclosure";
import type { ViewState } from "./useViewState";

type CopyState = ViewState["copyState"];

function copyLabel(copyState: CopyState): string {
  if (copyState === "copied") {
    return "Copied. Paste in your AI chat";
  }
  if (copyState === "failed") {
    return "Copy failed. Select the prompt text";
  }
  return "Copy fix prompt";
}

function Findings({ findings }: { findings: string[] }): ReactElement {
  return (
    <ol className="diagnosis-findings">
      {findings.map((finding, index) => (
        <li key={finding}>
          <span className="diagnosis-index">{index + 1}</span>
          <span>{finding}</span>
        </li>
      ))}
    </ol>
  );
}

function DiagnosisActions({
  findingsCount,
  hasExample,
  disclosure,
  copyState,
  onCopy,
}: {
  findingsCount: number;
  hasExample: boolean;
  disclosure: DiagnosisDisclosure;
  copyState: CopyState;
  onCopy: () => void;
}): ReactElement {
  return (
    <div className="diagnosis-actions">
      {findingsCount > 0 ? (
        <button
          type="button"
          className={disclosure.findingsOpen ? "diagnosis-action-btn active" : "diagnosis-action-btn"}
          aria-expanded={disclosure.findingsOpen}
          onClick={disclosure.toggleFindings}
        >
          {disclosure.findingsOpen ? "Hide findings" : `Findings (${String(findingsCount)})`}
        </button>
      ) : null}
      {hasExample ? (
        <button
          type="button"
          className={disclosure.exampleOpen ? "diagnosis-action-btn active" : "diagnosis-action-btn"}
          aria-expanded={disclosure.exampleOpen}
          onClick={disclosure.toggleExample}
        >
          {disclosure.exampleOpen ? "Hide rewrite example" : "Show rewrite example"}
        </button>
      ) : null}
      <button type="button" className="diagnosis-action-btn fix-prompt-btn" onClick={onCopy}>
        {copyLabel(copyState)}
      </button>
    </div>
  );
}

export function DiagnosisBanner({
  diagnosis,
  copyState,
  onCopy,
}: {
  diagnosis: ProcedureDiagnosis;
  copyState: CopyState;
  onCopy: () => void;
}): ReactElement {
  const lead = diagnosisLead(diagnosis);
  const findings = diagnosisFindings(diagnosis.message);
  const disclosure = useDiagnosisDisclosure(diagnosis.message);
  const showPrompt = copyState === "failed" && diagnosis.fixPrompt.length > 0;
  return (
    <div className={`diagnosis-banner confidence-${diagnosis.confidence}`}>
      <div className="diagnosis-copy">
        <strong>{lead.title}</strong>
        <p className="diagnosis-hint">{lead.detail}</p>
        {disclosure.findingsOpen ? <Findings findings={findings} /> : null}
        {disclosure.exampleOpen && diagnosis.rewriteExample ? (
          <pre className="fix-prompt-text diagnosis-banner-example">{diagnosis.rewriteExample}</pre>
        ) : null}
        {showPrompt ? (
          <pre className="fix-prompt-text" tabIndex={0}>
            {diagnosis.fixPrompt}
          </pre>
        ) : null}
      </div>
      <DiagnosisActions
        findingsCount={findings.length}
        hasExample={Boolean(diagnosis.rewriteExample)}
        disclosure={disclosure}
        copyState={copyState}
        onCopy={onCopy}
      />
    </div>
  );
}
