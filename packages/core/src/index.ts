export { scan, runAxe, AXE_TAGS, type ScanOptions } from './scan.js';
export {
  buildReport,
  DISCLAIMER,
  type Report,
  type Issue,
  type LawResult,
  type LawRef,
  type FailingElement,
  type ReportOptions,
} from './report.js';
export { LAWS, lawCovers, lawsForCriterion, type Law, type Jurisdiction } from './laws.js';
export { WCAG, inConformanceTarget, scFromAxeTag, type SuccessCriterion, type WcagLevel, type WcagVersion } from './wcag.js';
export { FIXES } from './fixes.js';
export { isPrivateAddress, hostIsPrivate } from './network.js';
export { toMarkdown, type MarkdownOptions } from './markdown.js';
