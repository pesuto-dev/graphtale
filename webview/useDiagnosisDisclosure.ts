import { useState } from "react";

export interface DiagnosisDisclosure {
  findingsOpen: boolean;
  exampleOpen: boolean;
  toggleFindings: () => void;
  toggleExample: () => void;
}

/** Findings and the rewrite sample start closed, and close again when the diagnosis changes. */
export function useDiagnosisDisclosure(resetKey: string): DiagnosisDisclosure {
  const [key, setKey] = useState(resetKey);
  const [findingsOpen, setFindingsOpen] = useState(false);
  const [exampleOpen, setExampleOpen] = useState(false);
  if (key !== resetKey) {
    setKey(resetKey);
    setFindingsOpen(false);
    setExampleOpen(false);
  }
  return {
    findingsOpen,
    exampleOpen,
    toggleFindings: () => {
      setFindingsOpen((open) => !open);
    },
    toggleExample: () => {
      setExampleOpen((open) => !open);
    },
  };
}
