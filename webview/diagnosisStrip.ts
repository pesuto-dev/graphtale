import { diagnosisNeededWhen, diagnosisTitle, type ProcedureDiagnosis } from "@shared/protocol";

const HEADING_MARK = "heuristic: headings, no order.";
const ROUTER_MARK = "router: routes to files, no order.";

export interface DiagnosisLead {
  title: string;
  detail: string;
}

export function diagnosisLead(diagnosis: ProcedureDiagnosis): DiagnosisLead {
  switch (diagnosis.confidence) {
    case "high":
      return { title: "", detail: "" };
    case "none":
      return { title: diagnosisTitle("none"), detail: diagnosisNeededWhen("none") };
    case "partial":
      return partialLead(diagnosis.message);
    default: {
      const _exhaustive: never = diagnosis.confidence;
      return _exhaustive;
    }
  }
}

/** Sentences the strip keeps behind Findings. The status mark is already the title. */
export function diagnosisFindings(message: string): string[] {
  const body = withoutStatusMark(message);
  if (body.length === 0) {
    return [];
  }
  return body.split(/(?<=\.)\s+(?=[A-Z])/).map((part) => part.trim()).filter((part) => part.length > 0);
}

function partialLead(message: string): DiagnosisLead {
  if (message.startsWith(HEADING_MARK)) {
    return {
      title: "Order is inferred",
      detail: "Flow read headings, not a procedure. Dashed lines are not an execution order.",
    };
  }
  if (message.startsWith(ROUTER_MARK)) {
    return {
      title: "Order is inferred",
      detail: "Flow read routes to files, not a procedure. Dashed lines are not an execution order.",
    };
  }
  return { title: diagnosisTitle("partial"), detail: diagnosisNeededWhen("partial") };
}

function withoutStatusMark(message: string): string {
  if (message.startsWith(HEADING_MARK)) {
    return message.slice(HEADING_MARK.length).trim();
  }
  if (message.startsWith(ROUTER_MARK)) {
    return message.slice(ROUTER_MARK.length).trim();
  }
  return message.trim();
}
