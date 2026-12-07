import { FilterSegments } from '@components/Common';
import { useQueryParams } from '@hooks/useQueryParams';
import { ConfigProvider } from 'antd';

const options = [
  { value: 'gb', title: 'Ghibli', icon: 'GB' },
  { value: 'rl', title: 'Realistic', icon: 'RL' },
  { value: 'px', title: 'Pixar', icon: 'PX' },
  { value: 'fx', title: 'Fox', icon: 'FX' },
  { value: 'zt', title: 'ZT', icon: 'ZT' },
];

export function SuspectsStyleVariantSelector() {
  const { addParam, queryParams } = useQueryParams();
  const variant = queryParams.get('variant') || 'gb';

  return (
    <ConfigProvider theme={{ components: { Segmented: { fontSize: 12, controlPaddingHorizontal: 5 } } }}>
      <FilterSegments
        label="Style Variant"
        onChange={(value) => addParam('variant', value)}
        options={options}
        value={variant}
      />
    </ConfigProvider>
  );
}
