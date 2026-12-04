import { ArrowUpOutlined, GoogleOutlined } from '@ant-design/icons';
import { useFirestoreConsoleUrl } from '@hooks/useBaseUrl';
import { Typography } from 'antd';

type FirestoreConsoleLinkProps = {
  path: string;
  label?: string;
  disabled?: boolean;
} & React.ComponentProps<typeof Typography.Link>;

export function FirestoreConsoleLink({ path, label, disabled, ...rest }: FirestoreConsoleLinkProps) {
  const { getConsoleUrl } = useFirestoreConsoleUrl();

  return (
    <Typography.Link
      disabled={disabled}
      href={getConsoleUrl(path)}
      target="_blank"
      {...rest}
    >
      <GoogleOutlined /> {label ?? 'Console'} <ArrowUpOutlined style={{ rotate: '45deg' }} />
    </Typography.Link>
  );
}
