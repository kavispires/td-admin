import { CheckSquareOutlined, DownOutlined } from '@ant-design/icons';
import { downloadObjectAsFile } from '@utils/json';
import { Alert, App, Badge, Button, type ButtonProps, Cascader, Dropdown, Modal, Space, Spin } from 'antd';
import { isEmpty, mapValues, pick } from 'lodash';
import { useEffect, useMemo, useRef, useState } from 'react';

type DownloadData = PlainObject | Promise<PlainObject> | (() => PlainObject | Promise<PlainObject>);

type DownloadButtonProps = {
  /** Object or preparation function to resolve when downloading. */
  data: DownloadData;
  /** Name of the downloaded file. */
  fileName: string;
  /** Whether there is staged data to publish. */
  hasNewData?: boolean;
  /** External operation that prevents downloading. */
  loading?: boolean;
} & Omit<ButtonProps, 'onClick' | 'loading'>;

const resolveData = async (data: DownloadData): Promise<PlainObject> =>
  typeof data === 'function' ? await data() : await data;

function isDownloadDictionary(data: unknown): data is Dictionary<Dictionary<unknown>> {
  return (
    typeof data === 'object' &&
    data !== null &&
    !Array.isArray(data) &&
    Object.values(data).every((value) => typeof value === 'object' && value !== null && !Array.isArray(value))
  );
}

export function DownloadButton({
  data,
  fileName,
  loading: externalLoading,
  children,
  hasNewData,
  block,
  disabled,
  ...props
}: DownloadButtonProps) {
  const { notification } = App.useApp();
  const [internalLoading, setInternalLoading] = useState(false);
  const [selectiveMode, setSelectiveMode] = useState(false);
  const downloading = useRef(false);
  const externallyBlocked = useRef(false);
  externallyBlocked.current = Boolean(disabled || externalLoading);
  const loading = internalLoading || externalLoading;
  const unavailable = Boolean(disabled || loading);
  const label = children ?? 'Download JSON';

  useEffect(() => {
    if (disabled || externalLoading) setSelectiveMode(false);
  }, [disabled, externalLoading]);

  const handleDownload = async () => {
    if (externallyBlocked.current || downloading.current) return;
    downloading.current = true;
    setInternalLoading(true);
    try {
      const prepared = await resolveData(data);
      if (!externallyBlocked.current) downloadObjectAsFile(prepared, fileName);
    } catch (error) {
      notification.error({
        title: 'Download failed',
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      downloading.current = false;
      setInternalLoading(false);
    }
  };

  return (
    <>
      <Space.Compact style={block ? { width: '100%' } : undefined}>
        <Button
          {...props}
          block={block}
          disabled={unavailable}
          loading={loading}
          onClick={handleDownload}
          style={block ? { minWidth: 0, ...props.style } : props.style}
        >
          <span
            style={block ? { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' } : undefined}
            title={block ? (props.title ?? (typeof label === 'string' ? label : undefined)) : undefined}
          >
            {label}
          </span>
          {hasNewData && <Badge status="warning" />}
        </Button>
        <Dropdown
          disabled={unavailable}
          menu={{
            items: [{ key: 'selective', label: 'Selective Download', icon: <CheckSquareOutlined /> }],
            onClick: () => {
              if (!externallyBlocked.current && !downloading.current) setSelectiveMode(true);
            },
          }}
        >
          <Button
            aria-label="Download options"
            disabled={unavailable}
            icon={<DownOutlined />}
          />
        </Dropdown>
      </Space.Compact>
      {selectiveMode && (
        <SelectiveModal
          data={data}
          disabled={unavailable}
          fileName={fileName}
          key={fileName}
          onClose={() => setSelectiveMode(false)}
        />
      )}
    </>
  );
}

type SelectiveModalProps = {
  /** Source captured freshly for each modal session. */
  data: DownloadData;
  /** Parent availability, including edits made while the modal is open. */
  disabled: boolean;
  /** Filename used to derive the selective export name. */
  fileName: string;
  /** Ends the session and discards its snapshot and selection. */
  onClose: () => void;
};

function SelectiveModal({ data, disabled, fileName, onClose }: SelectiveModalProps) {
  const { notification } = App.useApp();
  const [source] = useState(() => data);
  const [prepared, setPrepared] = useState<PlainObject>();
  const [error, setError] = useState<string>();
  const [isLoading, setIsLoading] = useState(true);
  const [selectedOptions, setSelectedOptions] = useState<string[][]>([]);

  useEffect(() => {
    let active = true;
    resolveData(source)
      .then((result) => {
        if (active) setPrepared(result);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : String(cause));
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [source]);

  const options = useMemo(() => {
    if (!isDownloadDictionary(prepared)) return [];
    return Array.from(new Set(Object.values(prepared).flatMap(Object.keys)))
      .sort()
      .map((key) => ({ label: key, value: key }));
  }, [prepared]);

  const canDownload =
    !disabled &&
    !isLoading &&
    !error &&
    isDownloadDictionary(prepared) &&
    !isEmpty(prepared) &&
    selectedOptions.length > 0;

  return (
    <Modal
      okButtonProps={{ disabled: !canDownload }}
      onCancel={onClose}
      onOk={() => {
        if (!canDownload || !isDownloadDictionary(prepared)) return;
        try {
          const selected = mapValues(prepared, (value) =>
            pick(
              value,
              selectedOptions.map(([key]) => key),
            ),
          );
          downloadObjectAsFile(selected, `${fileName.split('.')[0]}-selective.json`);
        } catch (cause) {
          notification.error({
            title: 'Download failed',
            description: cause instanceof Error ? cause.message : String(cause),
          });
        }
      }}
      open
      title="Selective Download"
    >
      {isLoading && <Spin />}
      {error && (
        <Alert
          showIcon
          title={error}
          type="error"
        />
      )}
      {!isLoading && !error && (
        <>
          {isEmpty(prepared) && (
            <Alert
              showIcon
              title="No data available for selective download."
              type="info"
            />
          )}
          {!isEmpty(prepared) && !isDownloadDictionary(prepared) && (
            <Alert
              showIcon
              title="Data is not in a dictionary format to support selective download."
              type="warning"
            />
          )}
          {isDownloadDictionary(prepared) && !isEmpty(prepared) && (
            <>
              <p>Select the fields you want to include in the download:</p>
              <Cascader
                disabled={disabled}
                multiple
                onChange={setSelectedOptions}
                options={options}
                placeholder="Select fields"
                showCheckedStrategy="SHOW_CHILD"
                style={{ width: '100%' }}
                value={selectedOptions}
              />
            </>
          )}
        </>
      )}
    </Modal>
  );
}
