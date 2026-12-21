import { Alert, Button, Collapse, Flex, Input, Popconfirm, Typography } from 'antd';
import { useId, useState } from 'react';
import {
  type ArchiveDirectory,
  readDailyArchiveDocuments,
  readDailyArchiveFolder,
  writeDailyArchiveFiles,
} from './utils/dailyArchiveIO';
import {
  ARCHIVE_START,
  type DailyArchivePlan,
  isArchiveDate,
  lastPublishedDate,
  planDailyArchive,
} from './utils/dailyArchivePlan';

type ExportPreview = {
  /** Folder explicitly selected for this preview and its eventual write. */
  directory: ArchiveDirectory;
  /** File contents at preview time, to detect intervening edits. */
  originals: ReadonlyMap<string, string>;
  /** Last Firestore date queried, inclusive. */
  cutoff: string;
  /** Number of dated Firestore documents read. */
  loaded: number;
  /** Date keys without a Firestore document. */
  missing: string[];
  /** Changes that can be applied and warnings about games or entries. */
  plan: DailyArchivePlan;
};

function chooseArchiveFolder() {
  const browser: Window & {
    showDirectoryPicker?: (options: { mode: 'readwrite' }) => Promise<ArchiveDirectory>;
  } = window;
  if (!browser.showDirectoryPicker) {
    throw new Error(
      'Local folder access is unavailable in this browser. Use Chrome or Edge on localhost or HTTPS.',
    );
  }
  return browser.showDirectoryPicker({ mode: 'readwrite' });
}

export function DailyArchiveExport() {
  const cutoffId = useId();
  const [cutoff, setCutoff] = useState(lastPublishedDate);
  const [preview, setPreview] = useState<ExportPreview>();
  const [busy, setBusy] = useState<'preview' | 'write'>();
  const [loaded, setLoaded] = useState(0);
  const [error, setError] = useState<string>();
  const [success, setSuccess] = useState<string>();
  const latest = lastPublishedDate();
  const validCutoff = isArchiveDate(cutoff) && cutoff >= ARCHIVE_START && cutoff <= latest;
  const canWrite = Boolean(!busy && preview?.plan.changes.size && !preview.plan.renames.size);

  const loadPreview = async () => {
    setBusy('preview');
    setPreview(undefined);
    setLoaded(0);
    setError(undefined);
    setSuccess(undefined);
    try {
      let directory: ArchiveDirectory;
      try {
        directory = await chooseArchiveFolder();
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        throw error;
      }
      if (directory.name !== 'archive') {
        throw new Error('Choose the archive folder inside your local td-resources checkout.');
      }
      const originals = await readDailyArchiveFolder(directory);
      if (!originals.size) {
        throw new Error('No existing Daily archive files were found. Choose td-resources/archive.');
      }
      const result = await readDailyArchiveDocuments(cutoff, setLoaded);
      setPreview({
        ...result,
        loaded: result.documents.size,
        directory,
        originals,
        cutoff,
        plan: planDailyArchive(originals, result.documents),
      });
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(undefined);
    }
  };

  const applyPreview = async () => {
    if (!preview || !canWrite || preview.cutoff !== cutoff || !validCutoff) return;
    setBusy('write');
    setError(undefined);
    try {
      await writeDailyArchiveFiles(preview.directory, preview.originals, preview.plan.changes);
      setSuccess(`Updated ${preview.plan.changes.size} local archive files.`);
    } catch (error) {
      setError(error instanceof Error ? error.message : String(error));
    } finally {
      setPreview(undefined);
      setBusy(undefined);
    }
  };

  return (
    <Collapse
      className="mb-6"
      items={[
        {
          key: 'export',
          label: 'Update local Daily archive',
          children: (
            <Flex
              gap={12}
              vertical
            >
              <Typography.Text>
                Read published puzzles from {ARCHIVE_START} onward. Choose your local{' '}
                <code>td-resources/archive</code> folder to preview updates. Nothing is written until you
                confirm.
              </Typography.Text>
              <Flex
                align="center"
                gap={8}
                wrap
              >
                <label htmlFor={cutoffId}>Published through</label>
                <Input
                  disabled={Boolean(busy)}
                  id={cutoffId}
                  max={latest}
                  min={ARCHIVE_START}
                  onChange={(event) => {
                    setCutoff(event.target.value);
                    setPreview(undefined);
                    setError(undefined);
                    setSuccess(undefined);
                  }}
                  status={validCutoff ? undefined : 'error'}
                  style={{ width: 170 }}
                  type="date"
                  value={cutoff}
                />
                <Button
                  disabled={!validCutoff || Boolean(busy)}
                  loading={busy === 'preview'}
                  onClick={loadPreview}
                >
                  Choose folder and preview
                </Button>
                <Popconfirm
                  disabled={!canWrite}
                  onConfirm={applyPreview}
                  title={`Write ${preview?.plan.changes.size ?? 0} files to your local archive folder?`}
                >
                  <Button
                    disabled={!canWrite}
                    loading={busy === 'write'}
                    type="primary"
                  >
                    Write archive files
                  </Button>
                </Popconfirm>
              </Flex>
              {!validCutoff && (
                <Typography.Text type="danger">
                  Choose a date from {ARCHIVE_START} through {latest}.
                </Typography.Text>
              )}
              {busy === 'preview' && (
                <Typography.Text aria-live="polite">
                  Preparing preview: {loaded} documents read.
                </Typography.Text>
              )}
              {error && (
                <Alert
                  showIcon
                  title={error}
                  type="error"
                />
              )}
              {success && (
                <Alert
                  showIcon
                  title={success}
                  type="success"
                />
              )}
              {preview && (
                <>
                  <Typography.Text>
                    {preview.loaded} documents read, {preview.missing.length} dates missing.{' '}
                    {preview.plan.added} puzzles added, {preview.plan.filled} backfilled,{' '}
                    {preview.plan.changes.size} files to write, {preview.plan.unchanged} unchanged.
                  </Typography.Text>
                  {!!preview.plan.renames.size && (
                    <>
                      <Alert
                        showIcon
                        title="Rename these local files before writing the backfill, then preview again."
                        type="warning"
                      />
                      <details open>
                        <summary>{preview.plan.renames.size} proposed filename changes</summary>
                        <ul>
                          {[...preview.plan.renames]
                            .sort(([a], [b]) => a.localeCompare(b))
                            .map(([old, name]) => (
                              <li key={old}>
                                {old} to {name}
                              </li>
                            ))}
                        </ul>
                      </details>
                    </>
                  )}
                  {!!preview.plan.changes.size && (
                    <details>
                      <summary>Proposed files</summary>
                      <ul>
                        {[...preview.plan.changes]
                          .sort(([a], [b]) => a.localeCompare(b))
                          .map(([name, { count }]) => (
                            <li key={name}>
                              {preview.originals.has(name) ? 'Update' : 'Create'} {name} ({count} puzzles)
                            </li>
                          ))}
                      </ul>
                    </details>
                  )}
                  {!!preview.plan.warnings.length && (
                    <details>
                      <summary>{preview.plan.warnings.length} archive warnings</summary>
                      <ul>
                        {preview.plan.warnings.map((warning, index) => (
                          <li key={`${index}:${warning}`}>{warning}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {!!preview.missing.length && (
                    <details>
                      <summary>Dates with no Firestore document</summary>
                      <Typography.Paragraph>{preview.missing.join(', ')}</Typography.Paragraph>
                    </details>
                  )}
                </>
              )}
            </Flex>
          ),
        },
      ]}
      size="small"
    />
  );
}
