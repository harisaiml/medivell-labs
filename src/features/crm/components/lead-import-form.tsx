"use client";

import { useMemo, useState, useTransition } from "react";
import { importLeadsAction } from "../actions";
import {
  autoMapLeadHeaders, initialLeadImportActionState, leadImportFields,
  MAX_LEAD_IMPORT_FILE_BYTES, MAX_LEAD_IMPORT_ROWS, parseCsv, prepareLeadImportRows,
  type ImportedLead, type LeadImportPreviewRow, type LeadImportTarget,
} from "../lead-import";

type ParsedFile = { name: string; headers: string[]; rows: unknown[][]; mapping: LeadImportTarget[] };

function previewValue(row: LeadImportPreviewRow, key: keyof LeadImportPreviewRow["preview"]): string {
  return row.preview[key] || "—";
}

export function LeadImportForm() {
  const [state, setState] = useState(initialLeadImportActionState);
  const [pending, startTransition] = useTransition();
  const [parsedFile, setParsedFile] = useState<ParsedFile | null>(null);
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsing, setParsing] = useState(false);
  const [hidePreviousResult, setHidePreviousResult] = useState(false);
  const [inputRevision, setInputRevision] = useState(0);
  const [resultRevision, setResultRevision] = useState<number | null>(null);
  const rows = useMemo(
    () => parsedFile ? prepareLeadImportRows(parsedFile.headers, parsedFile.rows, parsedFile.mapping) : [],
    [parsedFile],
  );
  const validRows = rows.filter((row): row is LeadImportPreviewRow & { record: ImportedLead } => row.record !== null && row.error === null);
  const currentOutcomes = !hidePreviousResult && resultRevision === inputRevision ? state.outcomes : [];
  const outcomesByRow = new Map(currentOutcomes.map((item) => [item.rowNumber, item.status]));
  const attemptedRecords = useMemo(() => {
    const attempted = new Set<string>();
    if (resultRevision === inputRevision) {
      const recordsByRow = new Map(rows.filter((row): row is LeadImportPreviewRow & { record: ImportedLead } => row.record !== null).map((row) => [row.rowNumber, row.record]));
      for (const outcome of state.outcomes) {
        const record = recordsByRow.get(outcome.rowNumber);
        if (record) attempted.add(JSON.stringify(record));
      }
    }
    return attempted;
  }, [inputRevision, resultRevision, rows, state.outcomes]);
  const rowsToImport = validRows.filter((row) => !attemptedRecords.has(JSON.stringify(row.record)));

  function submitImport(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setHidePreviousResult(true);
    startTransition(async () => {
      try {
        const result = await importLeadsAction(state, formData);
        setState(result);
        setResultRevision(inputRevision);
        setHidePreviousResult(false);
      } catch {
        setState({ error: "The import response was interrupted. Check the CRM before retrying this file.", success: null, outcomes: [] });
        setResultRevision(inputRevision);
        setHidePreviousResult(false);
      }
    });
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    setParseError(null);
    setParsedFile(null);
    setHidePreviousResult(true);
    setInputRevision((revision) => revision + 1);
    if (!file) return;
    if (file.size > MAX_LEAD_IMPORT_FILE_BYTES) {
      setParseError("This file is larger than 5 MB. Split it into smaller files and try again.");
      return;
    }

    setParsing(true);
    try {
      let table: unknown[][];
      if (file.name.toLowerCase().endsWith(".csv")) {
        table = parseCsv(await file.text());
      } else if (file.name.toLowerCase().endsWith(".xlsx")) {
        const { readSheet } = await import("read-excel-file/browser");
        table = await readSheet(file, 0);
      } else {
        throw new Error("Choose a CSV or modern Excel (.xlsx) file.");
      }
      if (table.length < 2) throw new Error("The first worksheet needs a header row and at least one lead row.");
      const headers = table[0].map((value, index) => String(value ?? "").trim() || `Column ${index + 1}`);
      if (!headers.some((header) => !/^Column \d+$/.test(header))) throw new Error("Add column names to the first row of the spreadsheet.");
      const dataRows = table.slice(1);
      const leadRowCount = dataRows.filter((row) => row.some((value) => String(value ?? "").trim())).length;
      if (leadRowCount > MAX_LEAD_IMPORT_ROWS) {
        throw new Error(`This file has ${leadRowCount} lead rows. Import up to ${MAX_LEAD_IMPORT_ROWS} rows at a time.`);
      }
      setParsedFile({ name: file.name, headers, rows: dataRows, mapping: autoMapLeadHeaders(headers) });
    } catch (error) {
      setParseError(error instanceof Error ? error.message : "Could not read this spreadsheet. Check the file and try again.");
    } finally {
      setParsing(false);
    }
  }

  function updateMapping(column: number, target: LeadImportTarget) {
    setParsedFile((current) => current ? {
      ...current,
      mapping: current.mapping.map((existing, index) => index === column ? target : existing),
    } : current);
    setHidePreviousResult(true);
    setInputRevision((revision) => revision + 1);
  }

  return (
    <details className="crm-disclosure crm-lead-import-disclosure">
      <summary>Import leads</summary>
      <div className="crm-lead-import-panel">
        <p className="crm-lead-import-help">Choose a CSV or XLSX file. Map each column, review the rows, then import. The file stays on this device; only the mapped lead details are submitted.</p>
        <label className="crm-field">
          <span>Lead spreadsheet</span>
          <input type="file" accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={handleFileChange} aria-describedby="crm-lead-import-file-help" />
          <small id="crm-lead-import-file-help">CSV or modern Excel (.xlsx) · first worksheet · max 5 MB and {MAX_LEAD_IMPORT_ROWS} lead rows</small>
        </label>
        {parsing && <p className="crm-lead-import-message" role="status">Reading your spreadsheet…</p>}
        {parseError && <p className="crm-form-message error" role="alert">{parseError}</p>}
        {parsedFile && <>
          <p className="crm-lead-import-summary" aria-live="polite"><strong>{parsedFile.name}</strong> · {rowsToImport.length} ready · {rows.length - validRows.length} needs attention{validRows.length - rowsToImport.length ? ` · ${validRows.length - rowsToImport.length} already attempted` : ""}</p>
          <fieldset className="crm-lead-import-mapping">
            <legend>Column mapping</legend>
            <div>{parsedFile.headers.map((header, column) => (
              <label className="crm-field" key={`${column}:${header}`}>
                <span title={header}>{header}</span>
                <select aria-label={`Map column ${header}`} value={parsedFile.mapping[column] ?? "additional"} onChange={(event) => updateMapping(column, event.target.value as LeadImportTarget)}>
                  <option value="additional">Preserve in Notes</option>
                  {leadImportFields.map((field) => {
                    const mappedElsewhere = parsedFile.mapping.some((target, index) => index !== column && target === field.key);
                    return <option key={field.key} value={field.key} disabled={mappedElsewhere}>{field.label}{mappedElsewhere ? " · already mapped" : ""}</option>;
                  })}
                </select>
              </label>
            ))}</div>
          </fieldset>
          <div className="crm-lead-import-preview" role="region" aria-label="Lead import preview" tabIndex={0}>
            <table className="crm-table">
              <thead><tr><th scope="col">Row</th><th scope="col">Company</th><th scope="col">Contact</th><th scope="col">Email</th><th scope="col">Result</th></tr></thead>
              <tbody>{rows.map((row) => {
                const outcome = hidePreviousResult ? undefined : outcomesByRow.get(row.rowNumber);
                return <tr key={row.rowNumber}>
                  <td>{row.rowNumber}</td><td>{previewValue(row, "companyName")}</td><td>{previewValue(row, "contactName")}</td><td>{previewValue(row, "contactEmail")}</td>
                  <td>{outcome ?? row.error ?? "Ready"}</td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          <form onSubmit={submitImport} className="crm-lead-import-submit">
            <input type="hidden" name="records" value={JSON.stringify(rowsToImport.map(({ rowNumber, record }) => ({ rowNumber, record })))} />
            {!hidePreviousResult && state.success && <p className="crm-form-message success" aria-live="polite">{state.success}</p>}
            {!hidePreviousResult && state.error && <p className="crm-form-message error" role="alert">{state.error}</p>}
            <button className="crm-button primary" type="submit" disabled={pending || rowsToImport.length === 0}>{pending ? "Importing leads…" : `Import ${rowsToImport.length} lead${rowsToImport.length === 1 ? "" : "s"}`}</button>
          </form>
        </>}
      </div>
    </details>
  );
}
