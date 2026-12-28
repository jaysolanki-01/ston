import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { useCRMData } from '../../contexts/CRMDataContext';
import { useAuth } from '../../contexts/AuthContext';
import { formatCurrency } from '../../utils/timezone';
import { stageMeta } from '../../utils/stages';
import {
  autoMapColumns,
  ColumnMapping,
  downloadImportTemplateCsv,
  IMPORT_FIELDS,
  ImportFieldKey,
  ParsedSheet,
  parseSpreadsheetFile,
  prepareImportRows,
} from '../../utils/importLeads';

interface ImportLeadsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type Step = 'upload' | 'map' | 'preview' | 'done';

export const ImportLeadsModal: React.FC<ImportLeadsModalProps> = ({ isOpen, onClose }) => {
  const { leads, importLeads } = useCRMData();
  const { currentUser, isAdmin, users } = useAuth();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>('upload');
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [fileName, setFileName] = useState('');
  const [sheets, setSheets] = useState<ParsedSheet[]>([]);
  const [sheetIdx, setSheetIdx] = useState(0);
  const [mapping, setMapping] = useState<ColumnMapping>({});
  const [duplicateMode, setDuplicateMode] = useState<'skip' | 'import'>('skip');
  const [assignToId, setAssignToId] = useState(currentUser?.id || '');
  const [previewFilter, setPreviewFilter] = useState<'all' | 'ready' | 'duplicate' | 'invalid'>('all');
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null);

  const reset = () => {
    setStep('upload');
    setDragging(false);
    setLoading(false);
    setError('');
    setFileName('');
    setSheets([]);
    setSheetIdx(0);
    setMapping({});
    setDuplicateMode('skip');
    setAssignToId(currentUser?.id || '');
    setPreviewFilter('all');
    setResult(null);
  };

  useEffect(() => {
    if (isOpen) reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [isOpen, onClose]);

  const activeSheet = sheets[sheetIdx];
  const headers = activeSheet?.rows[0] || [];
  const dataRows = useMemo(() => (activeSheet ? activeSheet.rows.slice(1) : []), [activeSheet]);

  const prepared = useMemo(
    () => (activeSheet ? prepareImportRows(dataRows, mapping, leads) : []),
    [activeSheet, dataRows, mapping, leads]
  );

  const counts = useMemo(() => {
    let ready = 0;
    let dupExisting = 0;
    let dupFile = 0;
    let invalid = 0;
    for (const r of prepared) {
      if (r.status === 'ready') ready++;
      else if (r.status === 'invalid') invalid++;
      else if (r.duplicate?.kind === 'existing') dupExisting++;
      else dupFile++;
    }
    return { ready, dupExisting, dupFile, duplicates: dupExisting + dupFile, invalid };
  }, [prepared]);

  if (!isOpen) return null;

  const hasIdentityMapping = mapping.company !== undefined || mapping.name !== undefined;
  const rowsToImport = prepared.filter(
    (r) => r.status === 'ready' || (duplicateMode === 'import' && r.status === 'duplicate')
  );
  const filteredPreview =
    previewFilter === 'all' ? prepared : prepared.filter((r) => r.status === previewFilter);

  const loadFile = async (file: File) => {
    setError('');
    setLoading(true);
    try {
      const parsed = await parseSpreadsheetFile(file);
      const first = parsed[0];
      if (!first || first.rows.length < 2) {
        throw new Error('The file needs a header row and at least one data row.');
      }
      setFileName(file.name);
      setSheets(parsed);
      setSheetIdx(0);
      setMapping(autoMapColumns(first.rows[0]));
      setStep('map');
    } catch (e: any) {
      setError(e?.message || 'Could not read that file. Please check the format and try again.');
    } finally {
      setLoading(false);
    }
  };

  const changeSheet = (idx: number) => {
    setSheetIdx(idx);
    const s = sheets[idx];
    if (s && s.rows.length > 0) setMapping(autoMapColumns(s.rows[0]));
  };

  const setFieldCol = (key: ImportFieldKey, val: string) => {
    setMapping((prev) => {
      const next = { ...prev };
      if (val === '') delete next[key];
      else next[key] = Number(val);
      return next;
    });
  };

  const runImport = () => {
    if (!rowsToImport.length) return;
    const ownerId = isAdmin && assignToId ? assignToId : currentUser?.id;
    const payload = rowsToImport.map((r) => ({ ...r.data, ownerId }));
    const imported = importLeads(payload);
    setResult({ imported, skipped: prepared.length - imported });
    setStep('done');
  };

  const activeUsers = users.filter((u) => u.status === 'ACTIVE');

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal max-w-4xl" role="dialog" aria-modal="true" aria-labelledby="imp-title">
        {/* Header */}
        <div className="modal-header">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-10 h-10 rounded-xl bg-brand-light text-brand flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              <FileSpreadsheet className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 id="imp-title" className="text-base font-semibold text-ink">
                Import leads from CSV or Excel
              </h2>
              <p className="text-sm text-slate-600 truncate">
                {fileName ? `${fileName} · ${dataRows.length} row${dataRows.length === 1 ? '' : 's'}` : 'Upload .csv, .tsv, or .xlsx — duplicates are detected automatically'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Stepper */}
        {step !== 'done' && (
          <div className="flex border-b border-line px-3 shrink-0" aria-label="Import progress">
            {(
              [
                ['upload', 'Upload file'],
                ['map', 'Map columns'],
                ['preview', 'Preview & import'],
              ] as [Step, string][]
            ).map(([id, label], i) => {
              const order = ['upload', 'map', 'preview'];
              const curIdx = order.indexOf(step);
              const done = i < curIdx;
              const active = id === step;
              return (
                <div
                  key={id}
                  className={`flex items-center gap-2 px-3.5 py-3 text-sm font-medium border-b-2 -mb-px whitespace-nowrap ${
                    active ? 'border-brand text-brand font-semibold' : 'border-transparent text-slate-600'
                  }`}
                >
                  <span
                    className={`w-5 h-5 rounded-full text-xs font-semibold flex items-center justify-center ${
                      done ? 'bg-emerald-100 text-emerald-700' : active ? 'bg-brand text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {done ? <Check className="w-3 h-3" aria-hidden="true" /> : i + 1}
                  </span>
                  {label}
                </div>
              );
            })}
          </div>
        )}

        {/* Body */}
        <div className="modal-body space-y-4">
          {error && (
            <div role="alert" className="p-3 rounded-xl border border-red-200 bg-red-50 text-sm text-red-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* Step 1: Upload */}
          {step === 'upload' && (
            <div className="space-y-4">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) void loadFile(f);
                }}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`rounded-2xl border-2 border-dashed p-10 text-center cursor-pointer transition-colors ${
                  dragging ? 'border-brand bg-brand-light/60' : 'border-slate-300 hover:border-brand hover:bg-slate-50'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.tsv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void loadFile(f);
                  }}
                />
                {loading ? (
                  <div className="flex flex-col items-center gap-2 text-slate-700">
                    <Loader2 className="w-8 h-8 animate-spin text-brand" aria-hidden="true" />
                    <span className="text-sm font-medium">Reading spreadsheet…</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <span className="w-12 h-12 rounded-xl bg-brand-light text-brand flex items-center justify-center">
                      <Upload className="w-6 h-6" aria-hidden="true" />
                    </span>
                    <p className="text-sm font-semibold text-ink">
                      Drop your CSV or Excel file here, or <span className="text-brand">browse</span>
                    </p>
                    <p className="text-xs text-slate-600">
                      Supports <strong>.xlsx</strong>, <strong>.csv</strong>, and <strong>.tsv</strong> files. Row 1 should contain column headers.
                    </p>
                  </div>
                )}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-line bg-slate-50 p-4">
                <div className="text-sm text-slate-700">
                  <div className="font-semibold text-ink">Duplicate protection built in</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    Phone numbers (ignoring spaces and +91/0 prefixes) and emails are checked against your existing leads and earlier rows in the file.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    downloadImportTemplateCsv();
                  }}
                  className="btn btn-secondary btn-sm shrink-0"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Download template
                </button>
              </div>
            </div>
          )}

          {/* Step 2: Map columns */}
          {step === 'map' && activeSheet && (
            <div className="space-y-4">
              {sheets.length > 1 && (
                <div className="flex flex-wrap items-center gap-3 p-3 rounded-xl bg-slate-50 border border-line">
                  <label htmlFor="imp-sheet" className="text-sm font-semibold text-ink">
                    Sheet:
                  </label>
                  <select
                    id="imp-sheet"
                    value={sheetIdx}
                    onChange={(e) => changeSheet(Number(e.target.value))}
                    className="select sm:max-w-xs"
                  >
                    {sheets.map((s, i) => (
                      <option key={s.name + i} value={i}>
                        {s.name} ({Math.max(0, s.rows.length - 1)} rows)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {!hasIdentityMapping && (
                <div role="alert" className="p-3 rounded-xl border border-amber-200 bg-amber-50 text-sm text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <span>Map at least <strong>Company</strong> or <strong>Contact name</strong> to continue.</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {IMPORT_FIELDS.map((field) => {
                  const selectedCol = mapping[field.key];
                  const sampleVal = selectedCol !== undefined ? dataRows[0]?.[selectedCol] : '';
                  return (
                    <div key={field.key} className="rounded-xl border border-line p-3 bg-white space-y-1.5">
                      <label htmlFor={`map-${field.key}`} className="text-xs font-semibold text-ink flex items-center justify-between gap-2">
                        <span>
                          {field.label}
                          {field.requiredHint && <span className="text-red-600 ml-0.5">*</span>}
                        </span>
                        {selectedCol !== undefined && <span className="text-[11px] font-medium text-emerald-700">Mapped</span>}
                      </label>
                      <select
                        id={`map-${field.key}`}
                        value={selectedCol === undefined ? '' : String(selectedCol)}
                        onChange={(e) => setFieldCol(field.key, e.target.value)}
                        className="select py-1.5 text-sm"
                      >
                        <option value="">— Skip —</option>
                        {headers.map((h, i) => (
                          <option key={`${i}-${h}`} value={i}>
                            {h || `Column ${i + 1}`}
                          </option>
                        ))}
                      </select>
                      {sampleVal && (
                        <div className="text-xs text-slate-500 truncate" title={sampleVal}>
                          e.g. {sampleVal}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-line">
                <fieldset className="rounded-xl border border-line bg-slate-50 p-3.5 space-y-2">
                  <legend className="text-xs font-semibold text-ink px-1">Duplicate phone or email</legend>
                  <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="dup-mode"
                      checked={duplicateMode === 'skip'}
                      onChange={() => setDuplicateMode('skip')}
                      className="mt-0.5 accent-brand"
                    />
                    <span>
                      <strong className="font-semibold text-ink">Skip duplicates</strong>{' '}
                      <span className="text-xs text-slate-600">(recommended)</span>
                    </span>
                  </label>
                  <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
                    <input
                      type="radio"
                      name="dup-mode"
                      checked={duplicateMode === 'import'}
                      onChange={() => setDuplicateMode('import')}
                      className="mt-0.5 accent-brand"
                    />
                    <span>Import duplicates anyway</span>
                  </label>
                </fieldset>

                {isAdmin && (
                  <div className="rounded-xl border border-line bg-slate-50 p-3.5 space-y-2">
                    <label htmlFor="imp-owner" className="text-xs font-semibold text-ink block">
                      Assign imported leads to
                    </label>
                    <select
                      id="imp-owner"
                      value={assignToId}
                      onChange={(e) => setAssignToId(e.target.value)}
                      className="select bg-white"
                    >
                      {activeUsers.map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.name} {u.id === currentUser?.id ? '(you)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 3: Preview */}
          {step === 'preview' && (
            <div className="space-y-4">
              {/* Summary pills */}
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter preview rows">
                {(
                  [
                    ['all', `All (${prepared.length})`, 'bg-slate-100 text-slate-800 border-slate-200'],
                    ['ready', `Ready (${counts.ready})`, 'bg-emerald-50 text-emerald-800 border-emerald-200'],
                    ['duplicate', `Duplicates (${counts.duplicates})`, 'bg-amber-50 text-amber-800 border-amber-200'],
                    ['invalid', `Invalid (${counts.invalid})`, 'bg-red-50 text-red-800 border-red-200'],
                  ] as [typeof previewFilter, string, string][]
                ).map(([key, label, tone]) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={previewFilter === key}
                    onClick={() => setPreviewFilter(key)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold border cursor-pointer transition-colors ${
                      previewFilter === key ? 'ring-2 ring-brand/40 border-brand ' + tone : tone + ' opacity-80 hover:opacity-100'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {counts.duplicates > 0 && (
                <p className="text-xs text-slate-600">
                  {counts.dupExisting > 0 && `${counts.dupExisting} match an existing CRM lead`}
                  {counts.dupExisting > 0 && counts.dupFile > 0 && ' · '}
                  {counts.dupFile > 0 && `${counts.dupFile} repeat an earlier row in this file`}
                  {' — '}
                  <strong>{duplicateMode === 'skip' ? 'will be skipped' : 'will be imported anyway'}</strong>.
                </p>
              )}

              <div className="table-container max-h-[340px] overflow-auto">
                <table className="table text-xs">
                  <thead>
                    <tr>
                      <th scope="col">Row</th>
                      <th scope="col">Status</th>
                      <th scope="col">Company &amp; contact</th>
                      <th scope="col">Phone / Email</th>
                      <th scope="col">Stage</th>
                      <th scope="col" className="text-right">Value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPreview.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-center text-slate-500 py-8">
                          No rows in this category.
                        </td>
                      </tr>
                    ) : (
                      filteredPreview.slice(0, 150).map((r) => {
                        const sm = stageMeta(r.data.stage);
                        return (
                          <tr key={r.rowNumber}>
                            <td className="tabular-nums text-slate-500">{r.rowNumber}</td>
                            <td>
                              {r.status === 'ready' && <span className="badge badge-green">Ready</span>}
                              {r.status === 'invalid' && (
                                <span className="badge badge-red" title={r.invalidReason}>
                                  Invalid
                                </span>
                              )}
                              {r.status === 'duplicate' && (
                                <span className="badge badge-amber">
                                  {r.duplicate?.kind === 'existing'
                                    ? `Dup (${r.duplicate.by})`
                                    : `In file (${r.duplicate?.by})`}
                                </span>
                              )}
                            </td>
                            <td>
                              <div className="font-semibold text-ink">{r.data.company || '—'}</div>
                              <div className="text-slate-600">{r.data.name || '—'}</div>
                              {r.duplicate?.kind === 'existing' && (
                                <div className="text-[11px] text-amber-700 mt-0.5">
                                  Matches: {r.duplicate.match.company}
                                </div>
                              )}
                              {r.duplicate?.kind === 'file' && (
                                <div className="text-[11px] text-amber-700 mt-0.5">
                                  Same as row {r.duplicate.firstRow}
                                </div>
                              )}
                              {r.invalidReason && (
                                <div className="text-[11px] text-red-600 mt-0.5">{r.invalidReason}</div>
                              )}
                            </td>
                            <td className="tabular-nums">
                              <div>{r.data.phone || '—'}</div>
                              <div className="text-slate-600 truncate max-w-[180px]">{r.data.email || '—'}</div>
                            </td>
                            <td>
                              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${sm.tint}`}>
                                <span className={`w-1.5 h-1.5 rounded-full ${sm.dot}`} aria-hidden="true" />
                                {sm.label}
                              </span>
                            </td>
                            <td className="text-right tabular-nums font-medium">
                              {r.data.dealValue > 0 ? formatCurrency(r.data.dealValue, r.data.currency) : '—'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {filteredPreview.length > 150 && (
                <p className="text-xs text-slate-500">
                  Showing first 150 of {filteredPreview.length} rows. All {rowsToImport.length} eligible rows will still be imported.
                </p>
              )}
            </div>
          )}

          {/* Step 4: Done */}
          {step === 'done' && result && (
            <div className="py-8 text-center space-y-3">
              <span className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
              </span>
              <h3 className="text-lg font-bold text-ink">
                {result.imported} lead{result.imported === 1 ? '' : 's'} imported
              </h3>
              <p className="text-sm text-slate-600">
                {result.skipped > 0
                  ? `${result.skipped} row${result.skipped === 1 ? ' was' : 's were'} skipped (duplicates or missing info).`
                  : 'Every row was imported cleanly with no duplicates found.'}
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="modal-footer">
          {step === 'upload' && (
            <button type="button" onClick={onClose} className="btn btn-ghost btn-md">
              Cancel
            </button>
          )}

          {step === 'map' && (
            <>
              <button type="button" onClick={reset} className="btn btn-ghost btn-md mr-auto">
                Choose another file
              </button>
              <button type="button" onClick={onClose} className="btn btn-ghost btn-md">
                Cancel
              </button>
              <button
                type="button"
                disabled={!hasIdentityMapping}
                onClick={() => setStep('preview')}
                className="btn btn-primary btn-md disabled:opacity-50"
              >
                Preview ({rowsToImport.length} ready)
              </button>
            </>
          )}

          {step === 'preview' && (
            <>
              <button type="button" onClick={() => setStep('map')} className="btn btn-secondary btn-md mr-auto">
                Back to mapping
              </button>
              <button type="button" onClick={onClose} className="btn btn-ghost btn-md">
                Cancel
              </button>
              <button
                type="button"
                disabled={rowsToImport.length === 0}
                onClick={runImport}
                className="btn btn-primary btn-md disabled:opacity-50"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                Import {rowsToImport.length} lead{rowsToImport.length === 1 ? '' : 's'}
              </button>
            </>
          )}

          {step === 'done' && (
            <button type="button" onClick={onClose} className="btn btn-primary btn-md">
              Done
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
