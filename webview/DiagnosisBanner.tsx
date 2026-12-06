import type { ReactElement } from "react";
import type { ProcedureDiagnosis } from "@shared/protocol";
import { diagnosisFindings, diagnosisLead } from "./diagnosisStrip";
import { useDiagnosisDisclosure } from "./useDiagnosisDisclosure";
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
          <span>{index + 1}</span>
          <span>{finding}</span>
        </li>
      ))}
    </ol>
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
        {diagnosis.rewriteExample ? (
          <button type="button" className="diagnosis-example-toggle" onClick={disclosure.toggleExample}>
            {disclosure.exampleOpen ? "Hide rewrite example" : "Show rewrite example"}
          </button>
        ) : null}
        {disclosure.exampleOpen && diagnosis.rewriteExample ? (
          <pre className="fix-prompt-text diagnosis-banner-example">{diagnosis.rewriteExample}</pre>
        ) : null}
        {showPrompt ? (
          <pre className="fix-prompt-text" tabIndex={0}>
            {diagnosis.fixPrompt}
          </pre>
        ) : null}
      </div>
      <div className="diagnosis-actions">
        {findings.length > 0 ? (
          <button type="button" aria-expanded={disclosure.findingsOpen} onClick={disclosure.toggleFindings}>
            {disclosure.findingsOpen ? "Hide findings" : `Findings (${String(findings.length)})`}
          </button>
        ) : null}
        <button type="button" className="fix-prompt-btn" onClick={onCopy}>
          {copyLabel(copyState)}
        </button>
      </div>
    </div>
  );
}
