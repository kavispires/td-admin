import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AIGeneratorContent } from './AIGeneratorContent';

const mocks = vi.hoisted(() => ({ data: '' }));
vi.mock('@hooks/useGenerativeContent', () => ({
  useGenerativeContent: () => ({ data: mocks.data, mutate: vi.fn() }),
}));
vi.mock('@microlink/react-json-view', () => ({
  default: ({ src }: { src: object }) => <pre>{JSON.stringify(src)}</pre>,
}));
beforeEach(() => {
  mocks.data = '';
});

describe('AI JSON output presentation', () => {
  it.each(['not JSON', 'null', '123', '"text"'])('shows an alert for unsupported output %s', (data) => {
    mocks.data = data;
    expect(renderToStaticMarkup(<AIGeneratorContent />)).toContain('AI Error');
  });
  it('renders a valid JSON object without changing the model response contract', () => {
    mocks.data = '{"result":true}';
    const html = renderToStaticMarkup(<AIGeneratorContent />);
    expect(html).toContain('&quot;result&quot;:true');
    expect(html).not.toContain('AI Error');
  });
});
